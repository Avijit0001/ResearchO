# Researcho Backend API

A FastAPI-powered backend for the Researcho application, providing AI-powered research assistance features using Ollama LLM.

## 🚀 Features

### 1. **Quick Report Generation**
Generate detailed technical reports on any topic with:
- Structured academic format
- Title, Abstract, Introduction, Methodology
- Analysis, Discussion, and Conclusions
- Automatic citation formatting

### 2. **Literature Review**
Search ArXiv for academic papers and generate comprehensive literature reviews:
- Automatic paper discovery from ArXiv
- AI-synthesized summaries
- Research gap identification
- Cohesive academic writing

### 3. **RAG Chat Interface**
Upload multiple PDF/DOCX documents and chat with your research materials:
- Multi-document support
- Context-aware responses
- Real-time WebSocket chat
- Document management APIs

### 4. **Presentation Generator**
Create PowerPoint presentations from research papers:
- Automatic slide generation from documents
- Editable slide preview
- Direct PPTX download
- Custom title and content editing

## 🛠️ Tech Stack

- **FastAPI** - Modern Python web framework
- **Ollama (via LangChain)** - Local LLM for content generation
- **LangChain** - Framework for RAG implementation
- **FAISS** - Vector store for document embeddings
- **HuggingFace** - Local embeddings (sentence-transformers)
- **ArXiv API** - Academic paper retrieval
- **python-pptx** - PowerPoint generation
- **PyPDF2 / python-docx** - Document text extraction
- **ReportLab** - PDF generation

## 📦 Prerequisites

- Python 3.12+
- Ollama installed and running locally ([https://ollama.ai](https://ollama.ai))
- pip, conda, or uv for package management

## 🚀 Installation

### 1. Create a virtual environment

```bash
# Using venv
python -m venv venv

# Windows
.\venv\Scripts\activate

# Linux/macOS
source venv/bin/activate
```

Or using uv:

```bash
uv venv
uv sync
```

### 2. Install dependencies

```bash
pip install -r requirements.txt
```

### 3. Set up Ollama

```bash
# Install Ollama from https://ollama.ai

# Pull the required model
ollama pull qwen3-vl:2b

# Start Ollama server (if not running as service)
ollama serve
```

### 4. Configure environment (optional)

```bash
# Copy the example file
cp .env.example .env

# Edit .env for any custom configurations
```

## 🏃 Running the Server

### Development Mode

```bash
python mainback.py
```

Or using uvicorn directly:

```bash
uvicorn mainback:app --reload --host 127.0.0.1 --port 8000
```

The API will be available at `http://localhost:8000`

### Production Mode

```bash
uvicorn mainback:app --host 0.0.0.0 --port 8000 --workers 4
```

## 📚 API Documentation

Once the server is running, visit:
- **Swagger UI**: [http://localhost:8000/docs](http://localhost:8000/docs)
- **ReDoc**: [http://localhost:8000/redoc](http://localhost:8000/redoc)

## 🔗 API Endpoints

### Health Check

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/` | GET | API information and available endpoints |
| `/api/health` | GET | Health check with timestamp |

### Quick Report

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/generate/report` | POST | Generate a technical report |

**Request Body:**
```json
{
  "content": "Your research topic or content"
}
```

### Literature Review

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/generate/review` | POST | Generate a literature review with ArXiv search |

**Request Body:**
```json
{
  "content": "Your research topic"
}
```

### RAG Chat

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/upload/pdf` | POST | Upload PDF/DOCX files for RAG |
| `/api/chat` | POST | Chat with uploaded documents |
| `/api/chat/ws` | WebSocket | Real-time chat connection |
| `/api/documents` | GET | List all uploaded documents |
| `/api/documents/{file_id}` | DELETE | Delete a specific document |
| `/api/documents` | DELETE | Clear all documents |

**Chat Request:**
```json
{
  "message": "Your question about the documents"
}
```

### PPTX Generation

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/generate/pptx` | POST | Generate PPTX from uploaded file |
| `/api/generate/pptx/from-id` | POST | Generate PPTX from stored file |
| `/api/pptx/download/{id}` | GET | Download generated presentation |
| `/api/pptx/update` | POST | Update slide content |

### Download Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/download/docx` | POST | Download content as DOCX |
| `/api/download/pdf` | POST | Download content as PDF |

## 📁 Project Structure

```
backend/
├── mainback.py         # Main FastAPI application
├── requirements.txt    # Python dependencies
├── pyproject.toml      # Project configuration (for uv/poetry)
├── .env.example        # Environment variables template
├── .env                # Environment variables (create from example)
└── README.md           # This file
```

## ⚙️ Configuration

### CORS Settings

The API is configured to accept requests from any origin during development. For production, update the CORS settings in `mainback.py`:

```python
app.add_middleware(
    CORSMiddleware,
    allow_origins=["https://yourdomain.com"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
```

### LLM Model

The default model is `qwen3-vl:2b` (multimodal). To change the model, update in `mainback.py`:

```python
llm = ChatOllama(model="your-preferred-model")
```

Popular alternatives:
- `llama3:8b` - Meta's Llama 3
- `mistral:7b` - Mistral AI
- `gemma2:9b` - Google's Gemma 2

## 🔧 Dependencies

### Core
- FastAPI, Uvicorn, Pydantic

### LLM
- langchain-ollama, langchain-core

### Document Processing
- PyPDF2, python-docx, python-pptx, reportlab

### RAG
- langchain, faiss-cpu, sentence-transformers, langchain-huggingface

### Research
- arxiv, langchain-community

## 📄 License

MIT License

---

**Part of the Researcho Project** - AI-powered research assistance made simple.
