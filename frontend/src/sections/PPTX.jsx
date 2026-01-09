import { useState, useRef } from 'react';
import { useApp } from '../contexts/AppContext';
import LoadingSpinner from '../components/LoadingSpinner';
import './PPTX.css';

function PPTX() {
    const [isDragging, setIsDragging] = useState(false);
    const [isGenerating, setIsGenerating] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [presentationData, setPresentationData] = useState(null);
    const [activeSlideIndex, setActiveSlideIndex] = useState(0);
    const [isEditing, setIsEditing] = useState(false);
    const [editedSlides, setEditedSlides] = useState(null);
    const [editedTitle, setEditedTitle] = useState('');
    // Store the actual file object for direct upload when generating PPTX
    const [uploadedFile, setUploadedFile] = useState(null);
    const [uploadedFileInfo, setUploadedFileInfo] = useState(null);
    const fileInputRef = useRef(null);
    const { actions } = useApp();

    const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

    const handleFileSelect = async (files) => {
        const file = files[0];
        if (!file) return;

        const validTypes = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
        const validExtensions = ['.pdf', '.docx'];
        const fileExtension = file.name.toLowerCase().slice(file.name.lastIndexOf('.'));

        if (!validTypes.includes(file.type) && !validExtensions.includes(fileExtension)) {
            actions.setError('Please upload a PDF or DOCX file only.');
            return;
        }

        if (file.size > 10 * 1024 * 1024) {
            actions.setError('File size must be less than 10MB.');
            return;
        }

        // Store the file directly in component state for later use
        setUploadedFile(file);
        setUploadedFileInfo({
            id: Date.now(),
            filename: file.name,
            uploadDate: new Date().toISOString(),
            size: file.size,
        });
        actions.clearError();
        // Clear previous presentation when new file is uploaded
        setPresentationData(null);
        setActiveSlideIndex(0);
        setIsEditing(false);
        setEditedSlides(null);
        setEditedTitle('');

        actions.addToast({
            type: 'success',
            message: 'File ready for presentation generation!',
        });
    };

    const handleDrop = (e) => {
        e.preventDefault();
        setIsDragging(false);
        const files = e.dataTransfer.files;
        if (files.length > 0) {
            handleFileSelect(files);
        }
    };

    const handleDragOver = (e) => {
        e.preventDefault();
        setIsDragging(true);
    };

    const handleDragLeave = () => {
        setIsDragging(false);
    };

    const handleGeneratePPTX = async () => {
        if (!uploadedFile) {
            actions.setError('Please upload a document first.');
            return;
        }

        setIsGenerating(true);
        setPresentationData(null);
        setIsEditing(false);
        setEditedSlides(null);

        try {
            const token = localStorage.getItem('researcho_token');

            // Create FormData and send file directly to the PPTX generation endpoint
            const formData = new FormData();
            formData.append('file', uploadedFile);

            const response = await fetch(`${API_BASE_URL}/api/generate/pptx`, {
                method: 'POST',
                headers: {
                    ...(token && { Authorization: `Bearer ${token}` }),
                },
                body: formData,
            });

            if (!response.ok) {
                const error = await response.json().catch(() => ({ detail: 'Failed to generate presentation' }));
                throw new Error(error.detail || 'Failed to generate presentation');
            }

            // The response is now JSON with preview data
            const data = await response.json();

            setPresentationData({
                presentation_id: data.presentation_id,
                title: data.title,
                slides: data.slides,
                message: data.message,
            });
            setEditedTitle(data.title);
            setEditedSlides(data.slides.map(slide => ({
                heading: slide.heading,
                bullets: [...slide.bullets]
            })));
            setActiveSlideIndex(0);

            actions.addToast({
                type: 'success',
                message: 'Presentation generated! Review and edit the slides before downloading.',
            });
        } catch (error) {
            console.error('PPTX generation error:', error);
            actions.setError(error.message || 'Failed to generate presentation. Please try again.');
        } finally {
            setIsGenerating(false);
        }
    };

    const handleDownloadPPTX = async () => {
        if (!presentationData?.presentation_id) {
            actions.setError('No presentation to download. Generate one first.');
            return;
        }

        try {
            const token = localStorage.getItem('researcho_token');

            const response = await fetch(`${API_BASE_URL}/api/pptx/download/${presentationData.presentation_id}`, {
                method: 'GET',
                headers: {
                    ...(token && { Authorization: `Bearer ${token}` }),
                },
            });

            if (!response.ok) {
                const error = await response.json().catch(() => ({ detail: 'Failed to download presentation' }));
                throw new Error(error.detail || 'Failed to download presentation');
            }

            const blob = await response.blob();
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${editedTitle.replace(/[^a-zA-Z0-9]/g, '_')}_presentation.pptx`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);

            actions.addToast({
                type: 'success',
                message: 'Presentation downloaded successfully!',
            });
        } catch (error) {
            console.error('Download error:', error);
            actions.setError(error.message || 'Failed to download presentation.');
        }
    };

    const handleSaveChanges = async () => {
        if (!presentationData?.presentation_id || !editedSlides) {
            return;
        }

        setIsSaving(true);

        try {
            const token = localStorage.getItem('researcho_token');

            const response = await fetch(`${API_BASE_URL}/api/pptx/update`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...(token && { Authorization: `Bearer ${token}` }),
                },
                body: JSON.stringify({
                    presentation_id: presentationData.presentation_id,
                    title: editedTitle,
                    slides: editedSlides,
                }),
            });

            if (!response.ok) {
                const error = await response.json().catch(() => ({ detail: 'Failed to save changes' }));
                throw new Error(error.detail || 'Failed to save changes');
            }

            const data = await response.json();

            setPresentationData({
                ...presentationData,
                title: data.title,
                slides: data.slides,
            });
            setIsEditing(false);

            actions.addToast({
                type: 'success',
                message: 'Changes saved successfully!',
            });
        } catch (error) {
            console.error('Save error:', error);
            actions.setError(error.message || 'Failed to save changes.');
        } finally {
            setIsSaving(false);
        }
    };

    const handleCancelEdit = () => {
        if (presentationData) {
            setEditedTitle(presentationData.title);
            setEditedSlides(presentationData.slides.map(slide => ({
                heading: slide.heading,
                bullets: [...slide.bullets]
            })));
        }
        setIsEditing(false);
    };

    const handleSlideHeadingChange = (index, value) => {
        const newSlides = [...editedSlides];
        newSlides[index] = { ...newSlides[index], heading: value };
        setEditedSlides(newSlides);
    };

    const handleBulletChange = (slideIndex, bulletIndex, value) => {
        const newSlides = [...editedSlides];
        newSlides[slideIndex] = {
            ...newSlides[slideIndex],
            bullets: newSlides[slideIndex].bullets.map((b, i) => i === bulletIndex ? value : b)
        };
        setEditedSlides(newSlides);
    };

    const handleAddBullet = (slideIndex) => {
        const newSlides = [...editedSlides];
        newSlides[slideIndex] = {
            ...newSlides[slideIndex],
            bullets: [...newSlides[slideIndex].bullets, '']
        };
        setEditedSlides(newSlides);
    };

    const handleRemoveBullet = (slideIndex, bulletIndex) => {
        const newSlides = [...editedSlides];
        newSlides[slideIndex] = {
            ...newSlides[slideIndex],
            bullets: newSlides[slideIndex].bullets.filter((_, i) => i !== bulletIndex)
        };
        setEditedSlides(newSlides);
    };

    const handleRemoveFile = () => {
        setUploadedFile(null);
        setUploadedFileInfo(null);
        setPresentationData(null);
        setActiveSlideIndex(0);
        setIsEditing(false);
        setEditedSlides(null);
        setEditedTitle('');
    };

    const formatDate = (dateString) => {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
    };

    const currentSlide = editedSlides ? editedSlides[activeSlideIndex] : null;

    return (
        <section className="pptx-section">
            <div className="section-container">
                <h2 className="section-title">Generate Presentation</h2>
                <p className="section-subtitle">Upload a single document and transform it into a professional PowerPoint presentation</p>

                <div className="pptx-layout">
                    <div className="sources-panel">
                        <h3 className="panel-title">Source Document</h3>

                        <div
                            className={`upload-area ${isDragging ? 'dragging' : ''}`}
                            onDrop={handleDrop}
                            onDragOver={handleDragOver}
                            onDragLeave={handleDragLeave}
                            onClick={() => fileInputRef.current?.click()}
                        >
                            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                <path d="M21 15V19C21 19.5304 20.7893 20.0391 20.4142 20.4142C20.0391 20.7893 19.5304 21 19 21H5C4.46957 21 3.96086 20.7893 3.58579 20.4142C3.21071 20.0391 3 19.5304 3 19V15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                <path d="M7 10L12 15L17 10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                <path d="M12 15V3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                            <p className="upload-text">
                                {isDragging ? 'Drop file here' : 'Select one PDF or DOCX file'}
                            </p>
                            <p className="upload-hint">Single document only • Max 10MB</p>
                        </div>

                        <input
                            ref={fileInputRef}
                            type="file"
                            accept=".pdf,.docx"
                            style={{ display: 'none' }}
                            onChange={(e) => handleFileSelect(e.target.files)}
                        />

                        <div className="document-list">
                            {!uploadedFileInfo ? (
                                <div className="empty-state">
                                    <p>No document selected</p>
                                    <p className="empty-hint">Upload a PDF or DOCX to get started</p>
                                </div>
                            ) : (
                                <div className="document-item">
                                    <div className="document-info">
                                        <div className="document-icon">
                                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                                <path d="M14 2H6C5.46957 2 4.96086 2.21071 4.58579 2.58579C4.21071 2.96086 4 3.46957 4 4V20C4 20.5304 4.21071 21.0391 4.58579 21.4142C4.96086 21.7893 5.46957 22 6 22H18C18.5304 22 19.0391 21.7893 19.4142 21.4142C19.7893 21.0391 20 20.5304 20 20V8L14 2Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                            </svg>
                                        </div>
                                        <div className="document-details">
                                            <p className="document-name">{uploadedFileInfo.filename}</p>
                                            <p className="document-date">{formatDate(uploadedFileInfo.uploadDate)}</p>
                                        </div>
                                    </div>
                                    <button
                                        className="delete-btn"
                                        onClick={handleRemoveFile}
                                        title="Remove file"
                                    >
                                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                            <path d="M18 6L6 18M6 6L18 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                        </svg>
                                    </button>
                                </div>
                            )}
                        </div>

                        <button
                            className="btn btn-primary generate-btn"
                            onClick={handleGeneratePPTX}
                            disabled={!uploadedFile || isGenerating}
                        >
                            {isGenerating ? 'Generating...' : 'Generate Presentation'}
                        </button>
                    </div>

                    <div className="preview-panel">
                        <div className="preview-header">
                            <h3 className="panel-title">Presentation Preview</h3>
                            {presentationData && editedSlides && (
                                <div className="edit-controls">
                                    {isEditing ? (
                                        <>
                                            <button
                                                className="btn btn-secondary btn-sm"
                                                onClick={handleCancelEdit}
                                                disabled={isSaving}
                                            >
                                                Cancel
                                            </button>
                                            <button
                                                className="btn btn-primary btn-sm"
                                                onClick={handleSaveChanges}
                                                disabled={isSaving}
                                            >
                                                {isSaving ? 'Saving...' : 'Save Changes'}
                                            </button>
                                        </>
                                    ) : (
                                        <button
                                            className="btn btn-secondary btn-sm"
                                            onClick={() => setIsEditing(true)}
                                        >
                                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                                <path d="M11 4H4C3.46957 4 2.96086 4.21071 2.58579 4.58579C2.21071 4.96086 2 5.46957 2 6V20C2 20.5304 2.21071 21.0391 2.58579 21.4142C2.96086 21.7893 3.46957 22 4 22H18C18.5304 22 19.0391 21.7893 19.4142 21.4142C19.7893 21.0391 20 20.5304 20 20V13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                                <path d="M18.5 2.50001C18.8978 2.10219 19.4374 1.87869 20 1.87869C20.5626 1.87869 21.1022 2.10219 21.5 2.50001C21.8978 2.89784 22.1213 3.4374 22.1213 4.00001C22.1213 4.56262 21.8978 5.10219 21.5 5.50001L12 15L8 16L9 12L18.5 2.50001Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                            </svg>
                                            Edit Slides
                                        </button>
                                    )}
                                </div>
                            )}
                        </div>

                        <div className="preview-content">
                            {isGenerating ? (
                                <LoadingSpinner text="Generating slides..." />
                            ) : presentationData && editedSlides ? (
                                <div className="slides-preview">
                                    {/* Title Section */}
                                    <div className="title-section">
                                        {isEditing ? (
                                            <input
                                                type="text"
                                                className="title-input"
                                                value={editedTitle}
                                                onChange={(e) => setEditedTitle(e.target.value)}
                                                placeholder="Presentation Title"
                                            />
                                        ) : (
                                            <h4 className="presentation-title">{editedTitle}</h4>
                                        )}
                                    </div>

                                    {/* Slide Navigator */}
                                    <div className="slide-navigator">
                                        {editedSlides.map((_, index) => (
                                            <button
                                                key={index}
                                                className={`slide-nav-btn ${activeSlideIndex === index ? 'active' : ''}`}
                                                onClick={() => setActiveSlideIndex(index)}
                                            >
                                                {index + 1}
                                            </button>
                                        ))}
                                    </div>

                                    {/* Current Slide */}
                                    {currentSlide && (
                                        <div className="slide-card">
                                            <div className="slide-header">
                                                <span className="slide-number">Slide {activeSlideIndex + 1}</span>
                                            </div>

                                            {isEditing ? (
                                                <>
                                                    <input
                                                        type="text"
                                                        className="slide-heading-input"
                                                        value={currentSlide.heading}
                                                        onChange={(e) => handleSlideHeadingChange(activeSlideIndex, e.target.value)}
                                                        placeholder="Slide Heading"
                                                    />
                                                    <div className="bullets-editor">
                                                        {currentSlide.bullets.map((bullet, bulletIndex) => (
                                                            <div key={bulletIndex} className="bullet-edit-row">
                                                                <span className="bullet-marker">•</span>
                                                                <input
                                                                    type="text"
                                                                    className="bullet-input"
                                                                    value={bullet}
                                                                    onChange={(e) => handleBulletChange(activeSlideIndex, bulletIndex, e.target.value)}
                                                                    placeholder="Bullet point"
                                                                />
                                                                <button
                                                                    className="remove-bullet-btn"
                                                                    onClick={() => handleRemoveBullet(activeSlideIndex, bulletIndex)}
                                                                    title="Remove bullet"
                                                                >
                                                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                                                        <path d="M18 6L6 18M6 6L18 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                                                    </svg>
                                                                </button>
                                                            </div>
                                                        ))}
                                                        <button
                                                            className="add-bullet-btn"
                                                            onClick={() => handleAddBullet(activeSlideIndex)}
                                                        >
                                                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                                                <path d="M12 5V19M5 12H19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                                            </svg>
                                                            Add Bullet Point
                                                        </button>
                                                    </div>
                                                </>
                                            ) : (
                                                <>
                                                    <h5 className="slide-heading">{currentSlide.heading}</h5>
                                                    <ul className="slide-bullets">
                                                        {currentSlide.bullets.map((bullet, bulletIndex) => (
                                                            <li key={bulletIndex}>{bullet}</li>
                                                        ))}
                                                    </ul>
                                                </>
                                            )}
                                        </div>
                                    )}

                                    {/* Slide Navigation Arrows */}
                                    <div className="slide-arrows">
                                        <button
                                            className="arrow-btn"
                                            onClick={() => setActiveSlideIndex(Math.max(0, activeSlideIndex - 1))}
                                            disabled={activeSlideIndex === 0}
                                        >
                                            ← Previous
                                        </button>
                                        <button
                                            className="arrow-btn"
                                            onClick={() => setActiveSlideIndex(Math.min(editedSlides.length - 1, activeSlideIndex + 1))}
                                            disabled={activeSlideIndex === editedSlides.length - 1}
                                        >
                                            Next →
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <>
                                    <div className="preview-icon">
                                        <svg width="64" height="64" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                            <path d="M4 4H20C21.1046 4 22 4.89543 22 6V18C22 19.1046 21.1046 20 20 20H4C2.89543 20 2 19.1046 2 18V6C2 4.89543 2.89543 4 4 4Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                            <path d="M2 14H22" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                            <path d="M12 4V20" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                        </svg>
                                    </div>
                                    <p>Upload a paper and generate a presentation to preview</p>
                                </>
                            )}
                        </div>

                        {presentationData && !isEditing && (
                            <button
                                className="btn btn-success download-btn"
                                onClick={handleDownloadPPTX}
                            >
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                    <path d="M21 15V19C21 19.5304 20.7893 20.0391 20.4142 20.4142C20.0391 20.7893 19.5304 21 19 21H5C4.46957 21 3.96086 20.7893 3.58579 20.4142C3.21071 20.0391 3 19.5304 3 19V15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                    <path d="M7 10L12 15L17 10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                    <path d="M12 15V3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                                Download PPTX
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </section>
    );
}

export default PPTX;
