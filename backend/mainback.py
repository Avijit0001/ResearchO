"""
FastAPI Backend for Researcho Application
==========================================
This backend provides APIs for:
1. Quick Report Generation - Generate technical reports using Ollama LLM
2. Literature Review - Search ArXiv and generate literature reviews
3. RAG Chat - Upload PDFs and chat with content using RAG
4. PPTX Generation - Generate PowerPoint presentations from documents
"""
import uvicorn
import os
import io
import re
import uuid
import tempfile
import asyncio
from pathlib import Path
from typing import List, Optional, Dict, Any
from datetime import datetime

from fastapi import FastAPI, HTTPException, UploadFile, File, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, StreamingResponse
from pydantic import BaseModel

# Ollama LLM via LangChain
from langchain_ollama import ChatOllama

# PDF Processing
import PyPDF2
from docx import Document as DocxDocument

# ArXiv for Literature Review
import arxiv
from langchain_community.retrievers import ArxivRetriever

# PPTX Generation
from pptx import Presentation
from pptx.util import Inches, Pt

# RAG Components
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_community.vectorstores import FAISS
from langchain_huggingface import HuggingFaceEmbeddings
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# Initialize FastAPI app
app = FastAPI(
    title="Researcho API",
    description="AI-powered research assistant API",
    version="1.0.0"
)

# CORS Configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, specify exact origins
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize Ollama LLM
llm = ChatOllama(model="qwen3-vl:2b")

# ============================================
# In-memory Storage
# ============================================

# RAG Chat storage - supports MULTIPLE documents for chat context
# Documents uploaded via /api/upload/pdf are stored here and combined for chat
rag_documents_store: Dict[str, Dict[str, Any]] = {}

# Legacy alias for backwards compatibility
documents_store = rag_documents_store

vector_stores: Dict[str, Any] = {}
embeddings = None

# Directory for temporary files
TEMP_DIR = Path(tempfile.gettempdir()) / "researcho"
TEMP_DIR.mkdir(exist_ok=True)

# PPTX storage - for generated presentations (preview then download flow)
# PPTX generation receives files directly via /api/generate/pptx
# It does NOT use the RAG documents store - completely separate workflow
presentations_store: Dict[str, Dict[str, Any]] = {}


# ============================================
# Pydantic Models
# ============================================

class ReportRequest(BaseModel):
    content: str

class ReportResponse(BaseModel):
    report: str

class ReviewRequest(BaseModel):
    content: str

class ReviewResponse(BaseModel):
    review: str

class ChatRequest(BaseModel):
    message: str

class ChatResponse(BaseModel):
    content: str
    citations: List[str] = []

class UploadResponse(BaseModel):
    id: str
    file_id: str
    filename: str
    message: str

class PPTXRequest(BaseModel):
    file_id: str

class PPTXResponse(BaseModel):
    message: str
    download_url: str

class SlidePreview(BaseModel):
    heading: str
    bullets: List[str]

class PPTXPreviewResponse(BaseModel):
    presentation_id: str
    title: str
    slides: List[SlidePreview]
    message: str

class SlideData(BaseModel):
    heading: str
    bullets: List[str]

class UpdateSlidesRequest(BaseModel):
    presentation_id: str
    title: str
    slides: List[SlideData]


# ============================================
# Helper Functions
# ============================================

def read_pdf(file_content: bytes) -> str:
    """Extract text from PDF file bytes."""
    try:
        pdf_reader = PyPDF2.PdfReader(io.BytesIO(file_content))
        text = ""
        for page in pdf_reader.pages:
            page_text = page.extract_text()
            if page_text:
                text += page_text + "\n"
        return text
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to read PDF: {str(e)}")


def read_docx(file_content: bytes) -> str:
    """Extract text from DOCX file bytes."""
    try:
        doc = DocxDocument(io.BytesIO(file_content))
        text = ""
        for para in doc.paragraphs:
            text += para.text + "\n"
        return text
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to read DOCX: {str(e)}")


def get_embeddings():
    """Get or initialize embeddings model using free local HuggingFace model."""
    global embeddings
    if embeddings is None:
        # Use free local HuggingFace embeddings - no API rate limits!
        embeddings = HuggingFaceEmbeddings(
            model_name="sentence-transformers/all-MiniLM-L6-v2",
            model_kwargs={'device': 'cpu'},
            encode_kwargs={'normalize_embeddings': True}
        )
    return embeddings


async def generate_with_ollama(prompt: str, system_instruction: str = "") -> str:
    """Generate content using Ollama model."""
    try:
        from langchain_core.messages import HumanMessage, SystemMessage
        
        messages = []
        if system_instruction:
            messages.append(SystemMessage(content=system_instruction))
        messages.append(HumanMessage(content=prompt))
        
        # Use ainvoke for async operation
        response = await llm.ainvoke(messages)
        return response.content
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Ollama API error: {str(e)}")


def parse_slides_content(content: str) -> List[Dict[str, Any]]:
    """Parse the LLM output into structured slide data."""
    slides = []
    current_slide = None
    
    for line in content.strip().split('\n'):
        line = line.strip()
        if line.upper().startswith('SLIDE'):
            if current_slide:
                slides.append(current_slide)
            # Extract heading after the colon
            heading = line.split(':', 1)[1].strip() if ':' in line else "Slide"
            current_slide = {'heading': heading, 'bullets': []}
        elif line.startswith('-') and current_slide:
            bullet = line[1:].strip()
            if bullet:
                current_slide['bullets'].append(bullet)
    
    if current_slide:
        slides.append(current_slide)
    
    return slides


def create_presentation(title: str, slides_data: List[Dict[str, Any]], output_path: str) -> str:
    """Create a PowerPoint presentation from structured data."""
    prs = Presentation()
    prs.slide_width = Inches(10)
    prs.slide_height = Inches(7.5)
    
    # Title Slide
    title_slide_layout = prs.slide_layouts[0]
    slide = prs.slides.add_slide(title_slide_layout)
    title_shape = slide.shapes.title
    subtitle = slide.placeholders[1]
    
    title_shape.text = title
    subtitle.text = "Generated from Research Paper"
    
    # Content Slides
    for slide_data in slides_data:
        bullet_slide_layout = prs.slide_layouts[1]
        slide = prs.slides.add_slide(bullet_slide_layout)
        
        # Set title
        title_shape = slide.shapes.title
        title_shape.text = slide_data['heading']
        
        # Add bullet points
        body_shape = slide.placeholders[1]
        text_frame = body_shape.text_frame
        text_frame.clear()
        
        for bullet in slide_data['bullets']:
            p = text_frame.add_paragraph()
            p.text = bullet
            p.level = 0
            p.font.size = Pt(18)
    
    prs.save(output_path)
    return output_path


# ============================================
# API Endpoints
# ============================================

@app.get("/")
async def root():
    """Root endpoint - API health check."""
    return {
        "status": "healthy",
        "message": "Researcho API is running",
        "version": "1.0.0",
        "endpoints": {
            "report": "/api/generate/report",
            "review": "/api/generate/review",
            "chat": "/api/chat",
            "upload": "/api/upload/pdf",
            "pptx": "/api/generate/pptx"
        }
    }


@app.get("/api/health")
async def health_check():
    """Health check endpoint."""
    return {"status": "healthy", "timestamp": datetime.now().isoformat()}


# ============================================
# Quick Report Generation
# ============================================

@app.post("/api/generate/report", response_model=ReportResponse)
async def generate_report(request: ReportRequest):
    """
    Generate a detailed technical report based on the input topic.
    Uses Ollama LLM to create a structured academic report.
    """
    if not request.content.strip():
        raise HTTPException(status_code=400, detail="Content cannot be empty")
    
    system_prompt = """You are an expert technical report writer.
If you require external facts or data, search for them using your knowledge.
Your final output must be a long, detailed, structured technical report with:
1. Title (1 line)
2. Abstract (1 paragraph, 200 words approximately)
3. Introduction (5 paragraphs, 500 words approximately)
4. Background / Literature (paragraphs as needed, 100 words per paragraph approximately)
5. Technical Framework / Methods (paragraphs as needed, 100 words per paragraph approximately)
6. Data & Evidence (paragraphs as needed, 100 words per paragraph approximately)
7. Analysis & Discussion (paragraphs as needed, 100 words per paragraph approximately)
8. Limitations (paragraphs as needed, 100 words per paragraph approximately)
9. Conclusion (paragraphs as needed, 100 words per paragraph approximately)
10. References

Always return **only the final report** and nothing else.
Apply Citation numbers like [1], [2] in the report text where appropriate. Try to use citations from Scientific Papers like IEEE, ACM, or Springer etc."""

    report = await generate_with_ollama(
        prompt=f"Write a comprehensive technical report on the following topic:\n\n{request.content}",
        system_instruction=system_prompt
    )
    
    return ReportResponse(report=report)


# ============================================
# Literature Review Generation
# ============================================

@app.post("/api/generate/review", response_model=ReviewResponse)
async def generate_review(request: ReviewRequest):
    """
    Generate a literature review by searching ArXiv for relevant papers
    and synthesizing them using Ollama LLM.
    """
    if not request.content.strip():
        raise HTTPException(status_code=400, detail="Topic cannot be empty")
    
    topic = request.content.strip()
    
    try:
        # Search ArXiv for relevant papers
        search = arxiv.Search(
            query=topic,
            max_results=15,
            sort_by=arxiv.SortCriterion.Relevance
        )
        
        arxiv_client = arxiv.Client()
        results = list(arxiv_client.results(search))
        
        if not results:
            # If no ArXiv results, generate a general literature review
            system_prompt = """You are a scientific research assistant. Generate a comprehensive 
            literature review on the given topic. Include key themes, findings, and identify 
            gaps in the research. Structure it academically with proper synthesis of ideas."""
            
            review = await generate_with_ollama(
                prompt=f"Generate a literature review on: {topic}",
                system_instruction=system_prompt
            )
            return ReviewResponse(review=review)
        
        # Initialize ArXiv retriever
        retriever = ArxivRetriever(
            load_max_docs=15,
            get_full_documents=False,
        )
        
        literature_paragraphs = []
        paper_count = 0
        
        system_prompt = """You are a helpful scientific research assistant. You will be provided with an Author name and a paragraph on the paper which consist of a small summary of entire paper. Your task is to generate a concise and informative literature review paragraph based on the provided information. The literature review should summarize the key themes, findings, and gaps in the existing research on the topic. Ensure that the review is well-structured, coherent, and free of plagiarism. Use your knowledge of scientific writing to create a review that would be suitable for publication in an academic journal. The literature review should be in one paragraph. Write just the paragraph and nothing else. Below is a template for the literature review:

Author et al. presented / discussed / explored / examined / investigated / analyzed / reviewed / highlighted / focused on / provided insights into [key themes or findings]. Their work revealed [specific results or conclusions], contributing to our understanding of [relevant topic]. However, they also identified gaps in the research, such as [mention any limitations or areas for future study]. Overall, this body of work underscores the importance of [relevant topic] and sets the stage for further investigation into [related areas]."""

        for result in results[:10]:  # Process top 10 papers
            try:
                paper_title = result.title.lower()
                
                # Get detailed paper info
                docs = retriever.get_relevant_documents(result.title)
                
                if docs:
                    doc = docs[0]
                    doc_title = doc.metadata.get('Title', '').lower()
                    
                    # Only process if titles match
                    if paper_title == doc_title or paper_title in doc_title or doc_title in paper_title:
                        paper_info = f"Author: [{doc.metadata.get('Authors', 'Unknown')}] Paper_Summary: [{doc.page_content[:2000]}]"
                        
                        para = await generate_with_ollama(
                            prompt=paper_info,
                            system_instruction=system_prompt
                        )
                        
                        literature_paragraphs.append(para)
                        paper_count += 1
                        
                        if paper_count >= 5:  # Limit to 5 detailed paragraphs
                            break
            except Exception as e:
                print(f"Error processing paper {result.title}: {e}")
                continue
        
        if literature_paragraphs:
            # Combine all paragraphs into a cohesive review
            combined_text = "\n\n".join(literature_paragraphs)
            
            # Generate a synthesis
            synthesis_prompt = f"""Based on the following literature review paragraphs, create a cohesive and comprehensive literature review on the topic "{topic}". 
            
Include:
1. An introduction to the research area
2. The synthesized literature paragraphs (improve coherence between them)
3. A conclusion summarizing key findings and research gaps

Literature paragraphs:
{combined_text}"""
            
            final_review = await generate_with_ollama(
                prompt=synthesis_prompt,
                system_instruction="You are an expert academic writer. Create a polished literature review that flows naturally and provides valuable insights."
            )
            
            return ReviewResponse(review=final_review)
        else:
            # Fallback: generate review without ArXiv
            system_prompt = """You are a scientific research assistant. Generate a comprehensive 
            literature review on the given topic. Include key themes, findings, and identify 
            gaps in the research. Structure it academically with proper synthesis of ideas."""
            
            review = await generate_with_ollama(
                prompt=f"Generate a literature review on: {topic}",
                system_instruction=system_prompt
            )
            return ReviewResponse(review=review)
            
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Literature review generation failed: {str(e)}")


# ============================================
# File Upload for RAG
# ============================================

@app.post("/api/upload/pdf", response_model=UploadResponse)
async def upload_pdf(files: List[UploadFile] = File(...)):
    """
    Upload multiple PDF or DOCX files.
    The content is extracted and stored in memory.
    """
    if not files:
        raise HTTPException(status_code=400, detail="No files provided")

    all_text_content = []
    filenames = []
    file_ids = []
    processed_files_count = 0

    for file in files:
        if not file.filename:
            continue

        # Validate file type
        allowed_extensions = ['.pdf', '.docx']
        file_ext = Path(file.filename).suffix.lower()

        if file_ext not in allowed_extensions:
            print(f"Skipping file with invalid type: {file.filename}")
            continue

        try:
            # Read file content
            file_content = await file.read()

            # Check file size (10MB limit per file)
            if len(file_content) > 10 * 1024 * 1024:
                print(f"Skipping file due to size > 10MB: {file.filename}")
                continue

            # Extract text based on file type
            if file_ext == '.pdf':
                text_content = read_pdf(file_content)
            else: # .docx
                text_content = read_docx(file_content)

            if not text_content.strip():
                print(f"Warning: Could not extract text from file {file.filename}")
                continue

            file_id = str(uuid.uuid4())
            documents_store[file_id] = {
                "id": file_id,
                "filename": file.filename,
                "content": text_content,
                "upload_date": datetime.now().isoformat(),
                "size": len(file_content)
            }
            all_text_content.append(text_content)
            filenames.append(file.filename)
            file_ids.append(file_id)
            processed_files_count += 1

        except Exception as e:
            print(f"Error processing file {file.filename}: {str(e)}")
            continue

    if not processed_files_count:
        raise HTTPException(status_code=400, detail="No files could be processed. Check file types and content.")

    # Build the combined content from ALL documents in the store (not just newly uploaded ones)
    # This ensures RAG chat has context from all uploaded PDFs, not just the latest batch
    all_documents_content = []
    for doc_id, doc_data in documents_store.items():
        if doc_id != 'main_chat_content' and 'content' in doc_data:
            all_documents_content.append(doc_data['content'])
    
    # Store the combined content for the chat session
    documents_store['main_chat_content'] = {
        "content": "\n\n--- NEW DOCUMENT ---\n\n".join(all_documents_content)
    }

    return UploadResponse(
        id=str(uuid.uuid4()),
        file_id=", ".join(file_ids),
        filename=", ".join(filenames),
        message=f"Successfully uploaded and processed {processed_files_count} files."
    )


@app.delete("/api/documents/{file_id}")
async def delete_rag_document(file_id: str):
    """
    Delete a specific document from RAG storage.
    This removes the document and updates the combined chat content.
    """
    if file_id not in documents_store:
        raise HTTPException(status_code=404, detail="Document not found")
    
    # Remove the document
    del documents_store[file_id]
    
    # Rebuild the combined content from remaining documents
    remaining_content = []
    for doc_id, doc_data in documents_store.items():
        if doc_id != 'main_chat_content' and 'content' in doc_data:
            remaining_content.append(doc_data['content'])
    
    # Update the combined content
    documents_store['main_chat_content'] = {
        "content": "\n\n--- NEW DOCUMENT ---\n\n".join(remaining_content)
    }
    
    return {"message": "Document deleted successfully", "remaining_documents": len(remaining_content)}


@app.delete("/api/documents")
async def clear_all_rag_documents():
    """
    Clear all documents from RAG storage.
    This is separate from PPTX - only clears RAG chat documents.
    """
    # Clear all documents except keep the structure
    documents_store.clear()
    documents_store['main_chat_content'] = {"content": ""}
    
    return {"message": "All RAG documents cleared successfully"}


# ============================================
# RAG Chat
# ============================================

@app.post("/api/chat", response_model=ChatResponse)
async def chat(request: ChatRequest):
    """
    Chat with uploaded documents.
    The content of uploaded documents is passed to the LLM as context.
    """
    if not request.message.strip():
        raise HTTPException(status_code=400, detail="Message cannot be empty")

    message = request.message.strip()
    context = ""

    # Check if there is content from uploaded documents
    if 'main_chat_content' in documents_store and documents_store['main_chat_content']['content']:
        context = documents_store['main_chat_content']['content']

    try:
        # Generate response
        if context:
            system_prompt = """You are a helpful research assistant. Answer the user's question based on the provided context from their uploaded documents. Be accurate and helpful. If the context doesn't contain relevant information, say so but try to provide general guidance."""

            prompt = f"""Context from uploaded documents:
---
{context}
---

User Question: {message}

Please provide a comprehensive answer based on the context above."""
        else:
            system_prompt = """You are a helpful research assistant. The user hasn't uploaded any documents yet. Provide helpful general information and suggest they upload relevant documents for more specific answers."""
            prompt = message

        response = await generate_with_ollama(prompt=prompt, system_instruction=system_prompt)

        # Citations are no longer generated from RAG, so return an empty list.
        return ChatResponse(content=response, citations=[])

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Chat processing failed: {str(e)}")


@app.websocket("/api/chat/ws")
async def chat_websocket(websocket: WebSocket):
    """WebSocket endpoint for real-time chat."""
    await websocket.accept()

    try:
        while True:
            data = await websocket.receive_json()
            message = data.get("message", "")

            if message:
                context = ""
                if 'main_chat_content' in documents_store and documents_store['main_chat_content']['content']:
                    context = documents_store['main_chat_content']['content']

                if context:
                    system_prompt = """You are a helpful research assistant. Answer the user's question based on the provided context from their uploaded documents."""
                    prompt = f"""Context from uploaded documents:\n---\n{context}\n---\n\nUser Question: {message}"""
                else:
                    system_prompt = """You are a helpful research assistant."""
                    prompt = message

                response = await generate_with_ollama(prompt=prompt, system_instruction=system_prompt)

                await websocket.send_json({
                    "content": response,
                    "citations": [] # No citations without RAG
                })

    except WebSocketDisconnect:
        print("WebSocket disconnected")
    except Exception as e:
        await websocket.send_json({"error": str(e)})


# ============================================
# PPTX Generation
# ============================================

@app.post("/api/generate/pptx", response_model=PPTXPreviewResponse)
async def generate_pptx(file: UploadFile = File(...)):
    """
    Generate a PowerPoint presentation from an uploaded PDF or DOCX file.
    Returns preview data for display in UI. Use /api/pptx/download/{presentation_id} to download.
    Uses Ollama LLM to extract key points and create slides.
    """
    if not file.filename:
        raise HTTPException(status_code=400, detail="No file provided")
    
    # Validate file type
    file_ext = Path(file.filename).suffix.lower()
    if file_ext not in ['.pdf', '.docx', '.txt']:
        raise HTTPException(status_code=400, detail="Invalid file type. Use PDF, DOCX, or TXT")
    
    try:
        # Read file content
        file_content = await file.read()
        
        # Extract text
        if file_ext == '.pdf':
            paper_content = read_pdf(file_content)
        elif file_ext == '.docx':
            paper_content = read_docx(file_content)
        else:
            paper_content = file_content.decode('utf-8')
        
        if not paper_content.strip():
            raise HTTPException(status_code=400, detail="Could not extract text from file")
        
        # Truncate if too long (context limit)
        if len(paper_content) > 15000:
            paper_content = paper_content[:15000]
        
        # Generate title
        title_prompt = f"""Based on the following research paper, generate a clear and concise presentation title (max 10 words):

Paper content:
{paper_content[:3000]}

Title:"""
        
        title = await generate_with_ollama(
            prompt=title_prompt,
            system_instruction="You are an expert at creating presentation titles. Return only the title, nothing else."
        )
        title = title.strip().replace('"', '').replace("'", "")[:100]
        
        # Generate slides content
        slides_prompt = f"""Based on the following research paper, create content for 5 slides (excluding title slide).
Each slide should have:
1. A clear heading
2. 3-5 bullet points summarizing key information

Format your response EXACTLY like this:
SLIDE 1: [Heading]
- [Bullet point 1]
- [Bullet point 2]
- [Bullet point 3]

SLIDE 2: [Heading]
- [Bullet point 1]
- [Bullet point 2]
- [Bullet point 3]

Continue this pattern for all 5 slides covering:
- Introduction/Background
- Methodology
- Key Findings/Results
- Discussion/Implications
- Conclusion/Future Work

Paper content:
{paper_content}

Slides:"""
        
        slides_content = await generate_with_ollama(
            prompt=slides_prompt,
            system_instruction="You are an expert at creating presentation slides. Follow the exact format specified."
        )
        
        # Parse slides
        slides_data = parse_slides_content(slides_content)
        
        if not slides_data:
            raise HTTPException(status_code=500, detail="Failed to generate slide content")
        
        # Generate presentation ID and store for later download
        presentation_id = str(uuid.uuid4())
        
        # Store presentation info (without file yet - will create on download or update)
        presentations_store[presentation_id] = {
            "title": title,
            "slides_data": slides_data,
            "file_path": None,  # Will be created when downloading
            "filename": f"presentation_{presentation_id[:8]}.pptx",
            "created_at": datetime.now().isoformat()
        }
        
        # Return preview data
        slides_preview = [
            SlidePreview(heading=slide["heading"], bullets=slide["bullets"])
            for slide in slides_data
        ]
        
        return PPTXPreviewResponse(
            presentation_id=presentation_id,
            title=title,
            slides=slides_preview,
            message="Presentation generated successfully! Review and edit the slides, then click download."
        )
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"PPTX generation failed: {str(e)}")


@app.post("/api/generate/pptx/from-id", response_model=PPTXPreviewResponse)
async def generate_pptx_from_id(request: PPTXRequest):
    """
    Generate a PowerPoint presentation from a previously uploaded file.
    Returns preview data for display in UI. Use /api/pptx/download/{presentation_id} to download.
    """
    file_id = request.file_id
    
    if file_id not in documents_store:
        raise HTTPException(status_code=404, detail="File not found. Please upload a file first.")
    
    doc = documents_store[file_id]
    paper_content = doc["content"]
    
    if len(paper_content) > 15000:
        paper_content = paper_content[:15000]
    
    try:
        # Generate title
        title = await generate_with_ollama(
            prompt=f"Generate a presentation title (max 10 words) for:\n{paper_content[:3000]}",
            system_instruction="Return only the title."
        )
        title = title.strip().replace('"', '').replace("'", "")[:100]
        
        # Generate slides
        slides_prompt = f"""Create 5 slides for a presentation. Format:
SLIDE 1: [Heading]
- [Point 1]
- [Point 2]
- [Point 3]

Cover: Introduction, Methodology, Results, Discussion, Conclusion

Content:
{paper_content}"""
        
        slides_content = await generate_with_ollama(prompt=slides_prompt)
        slides_data = parse_slides_content(slides_content)
        
        if not slides_data:
            raise HTTPException(status_code=500, detail="Failed to generate slides")
        
        # Generate presentation file
        presentation_id = str(uuid.uuid4())
        output_filename = f"presentation_{presentation_id[:8]}.pptx"
        output_path = str(TEMP_DIR / output_filename)
        
        create_presentation(title, slides_data, output_path)
        
        # Store presentation info for later download
        presentations_store[presentation_id] = {
            "title": title,
            "slides_data": slides_data,
            "file_path": output_path,
            "filename": output_filename,
            "created_at": datetime.now().isoformat()
        }
        
        # Return preview data
        slides_preview = [
            SlidePreview(heading=slide["heading"], bullets=slide["bullets"])
            for slide in slides_data
        ]
        
        return PPTXPreviewResponse(
            presentation_id=presentation_id,
            title=title,
            slides=slides_preview,
            message="Presentation generated successfully! Click download to save the file."
        )
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"PPTX generation failed: {str(e)}")


@app.get("/api/pptx/download/{presentation_id}")
async def download_pptx(presentation_id: str):
    """
    Download a previously generated PowerPoint presentation.
    Creates the PPTX file on-demand from stored slide data.
    """
    if presentation_id not in presentations_store:
        raise HTTPException(status_code=404, detail="Presentation not found. It may have expired.")
    
    pres = presentations_store[presentation_id]
    
    # Create the PPTX file on-demand
    output_path = str(TEMP_DIR / pres["filename"])
    create_presentation(pres["title"], pres["slides_data"], output_path)
    
    return FileResponse(
        path=output_path,
        filename=pres["filename"],
        media_type="application/vnd.openxmlformats-officedocument.presentationml.presentation"
    )


@app.post("/api/pptx/update", response_model=PPTXPreviewResponse)
async def update_slides(request: UpdateSlidesRequest):
    """
    Update the slides content for an existing presentation.
    Allows editing of slide headings and bullet points before download.
    """
    presentation_id = request.presentation_id
    
    if presentation_id not in presentations_store:
        raise HTTPException(status_code=404, detail="Presentation not found. It may have expired.")
    
    # Update the stored presentation data with the edited content
    slides_data = [
        {"heading": slide.heading, "bullets": slide.bullets}
        for slide in request.slides
    ]
    
    presentations_store[presentation_id]["title"] = request.title
    presentations_store[presentation_id]["slides_data"] = slides_data
    presentations_store[presentation_id]["updated_at"] = datetime.now().isoformat()
    
    # Return the updated preview
    slides_preview = [
        SlidePreview(heading=slide.heading, bullets=slide.bullets)
        for slide in request.slides
    ]
    
    return PPTXPreviewResponse(
        presentation_id=presentation_id,
        title=request.title,
        slides=slides_preview,
        message="Slides updated successfully! Click download to save the presentation."
    )


# ============================================
# Document Management
# ============================================

@app.get("/api/documents")
async def list_documents():
    """List all uploaded documents."""
    docs = [
        {
            "id": doc["id"],
            "filename": doc["filename"],
            "upload_date": doc["upload_date"],
            "size": doc["size"]
        }
        for doc in documents_store.values()
    ]
    return {"documents": docs}


@app.delete("/api/documents/{file_id}")
async def delete_document(file_id: str):
    """Delete an uploaded document."""
    if file_id not in documents_store:
        raise HTTPException(status_code=404, detail="Document not found")
    
    del documents_store[file_id]
    
    # Note: In production, you'd also want to rebuild the vector store
    # For simplicity, we're not doing that here
    
    return {"message": "Document deleted successfully"}


# ============================================
# Download Endpoints (for reports/reviews as files)
# ============================================

class DownloadRequest(BaseModel):
    content: str
    title: str = "Generated Report"

@app.post("/api/download/docx")
async def download_docx(request: DownloadRequest):
    """Generate and download content as DOCX file."""
    try:
        doc = DocxDocument()
        
        # Add title
        doc.add_heading(request.title, 0)
        
        # Parse and add content with proper formatting
        lines = request.content.split('\n')
        current_paragraph = []
        
        for line in lines:
            stripped = line.strip()
            
            # Handle headings (markdown style)
            if stripped.startswith('# '):
                if current_paragraph:
                    doc.add_paragraph(' '.join(current_paragraph))
                    current_paragraph = []
                doc.add_heading(stripped[2:], level=1)
            elif stripped.startswith('## '):
                if current_paragraph:
                    doc.add_paragraph(' '.join(current_paragraph))
                    current_paragraph = []
                doc.add_heading(stripped[3:], level=2)
            elif stripped.startswith('### '):
                if current_paragraph:
                    doc.add_paragraph(' '.join(current_paragraph))
                    current_paragraph = []
                doc.add_heading(stripped[4:], level=3)
            elif stripped.startswith('- ') or stripped.startswith('* '):
                if current_paragraph:
                    doc.add_paragraph(' '.join(current_paragraph))
                    current_paragraph = []
                # Add as bullet point
                p = doc.add_paragraph(stripped[2:], style='List Bullet')
            elif stripped.startswith(tuple(f'{i}.' for i in range(1, 100))):
                if current_paragraph:
                    doc.add_paragraph(' '.join(current_paragraph))
                    current_paragraph = []
                # Add as numbered list
                text = stripped.split('.', 1)[1].strip() if '.' in stripped else stripped
                p = doc.add_paragraph(text, style='List Number')
            elif stripped == '':
                if current_paragraph:
                    doc.add_paragraph(' '.join(current_paragraph))
                    current_paragraph = []
            else:
                # Remove markdown bold/italic
                cleaned = stripped.replace('**', '').replace('*', '').replace('__', '').replace('_', '')
                current_paragraph.append(cleaned)
        
        # Add any remaining paragraph
        if current_paragraph:
            doc.add_paragraph(' '.join(current_paragraph))
        
        # Save to bytes
        output = io.BytesIO()
        doc.save(output)
        output.seek(0)
        
        filename = request.title.replace(' ', '_').lower()[:30] + '.docx'
        
        return StreamingResponse(
            output,
            media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            headers={"Content-Disposition": f"attachment; filename={filename}"}
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"DOCX generation failed: {str(e)}")


@app.post("/api/download/pdf")
async def download_pdf(request: DownloadRequest):
    """Generate and download content as PDF file."""
    try:
        from reportlab.lib.pagesizes import letter, A4
        from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
        from reportlab.lib.units import inch
        from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, ListFlowable, ListItem
        from reportlab.lib.enums import TA_JUSTIFY, TA_LEFT, TA_CENTER
        
        # Create PDF in memory
        output = io.BytesIO()
        doc = SimpleDocTemplate(
            output,
            pagesize=A4,
            rightMargin=72,
            leftMargin=72,
            topMargin=72,
            bottomMargin=72
        )
        
        # Get styles
        styles = getSampleStyleSheet()
        
        # Create custom styles
        title_style = ParagraphStyle(
            'CustomTitle',
            parent=styles['Heading1'],
            fontSize=24,
            spaceAfter=30,
            alignment=TA_CENTER
        )
        
        heading1_style = ParagraphStyle(
            'CustomH1',
            parent=styles['Heading1'],
            fontSize=18,
            spaceAfter=12,
            spaceBefore=20
        )
        
        heading2_style = ParagraphStyle(
            'CustomH2',
            parent=styles['Heading2'],
            fontSize=14,
            spaceAfter=10,
            spaceBefore=15
        )
        
        body_style = ParagraphStyle(
            'CustomBody',
            parent=styles['Normal'],
            fontSize=11,
            spaceAfter=10,
            alignment=TA_JUSTIFY,
            leading=14
        )
        
        bullet_style = ParagraphStyle(
            'CustomBullet',
            parent=styles['Normal'],
            fontSize=11,
            leftIndent=20,
            spaceAfter=5
        )
        
        # Build content
        story = []
        
        # Add title
        story.append(Paragraph(request.title, title_style))
        story.append(Spacer(1, 20))
        
        # Parse content
        lines = request.content.split('\n')
        current_paragraph = []
        
        def clean_text(text):
            """Clean markdown and escape special characters for reportlab."""
            text = text.replace('**', '').replace('*', '').replace('__', '').replace('_', '')
            text = text.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')
            return text
        
        for line in lines:
            stripped = line.strip()
            
            if stripped.startswith('# '):
                if current_paragraph:
                    story.append(Paragraph(' '.join(current_paragraph), body_style))
                    current_paragraph = []
                story.append(Paragraph(clean_text(stripped[2:]), heading1_style))
            elif stripped.startswith('## '):
                if current_paragraph:
                    story.append(Paragraph(' '.join(current_paragraph), body_style))
                    current_paragraph = []
                story.append(Paragraph(clean_text(stripped[3:]), heading2_style))
            elif stripped.startswith('### '):
                if current_paragraph:
                    story.append(Paragraph(' '.join(current_paragraph), body_style))
                    current_paragraph = []
                story.append(Paragraph(clean_text(stripped[4:]), heading2_style))
            elif stripped.startswith('- ') or stripped.startswith('* '):
                if current_paragraph:
                    story.append(Paragraph(' '.join(current_paragraph), body_style))
                    current_paragraph = []
                story.append(Paragraph(f"• {clean_text(stripped[2:])}", bullet_style))
            elif stripped.startswith(tuple(f'{i}.' for i in range(1, 100))):
                if current_paragraph:
                    story.append(Paragraph(' '.join(current_paragraph), body_style))
                    current_paragraph = []
                story.append(Paragraph(clean_text(stripped), bullet_style))
            elif stripped == '':
                if current_paragraph:
                    story.append(Paragraph(' '.join(current_paragraph), body_style))
                    current_paragraph = []
                story.append(Spacer(1, 6))
            else:
                current_paragraph.append(clean_text(stripped))
        
        if current_paragraph:
            story.append(Paragraph(' '.join(current_paragraph), body_style))
        
        # Build PDF
        doc.build(story)
        output.seek(0)
        
        filename = request.title.replace(' ', '_').lower()[:30] + '.pdf'
        
        return StreamingResponse(
            output,
            media_type="application/pdf",
            headers={"Content-Disposition": f"attachment; filename={filename}"}
        )
        
    except ImportError:
        # Fallback if reportlab is not installed
        raise HTTPException(
            status_code=500, 
            detail="PDF generation requires reportlab library. Install it with: pip install reportlab"
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"PDF generation failed: {str(e)}")


# ============================================
# Main Entry Point
# ============================================

if __name__ == "__main__":

    uvicorn.run(app, host="127.0.0.1", port=8000, reload=True)
