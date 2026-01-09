import { useState } from 'react';
import { useApp } from '../contexts/AppContext';
import { useReportGeneration } from '../hooks/useReportGeneration';
import LoadingSpinner from '../components/LoadingSpinner';
import './Report.css';

function Report() {
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');
  const [canDownload, setCanDownload] = useState(false);
  const { actions } = useApp();
  const { generateReport, isLoading } = useReportGeneration();

  const handleGenerate = async () => {
    if (!input.trim()) {
      actions.setError('Please enter some content to generate a report.');
      return;
    }

    try {
      actions.setLoading(true);
      const result = await generateReport(input);
      setOutput(result);
      setCanDownload(true);
      actions.clearError();
    } catch (error) {
      actions.setError(error.message || 'Failed to generate report. Please try again.');
    } finally {
      actions.setLoading(false);
    }
  };

  const handleDownload = async (format) => {
    if (!output) return;

    try {
      const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';
      const token = localStorage.getItem('researcho_token');

      const endpoint = format === 'docx'
        ? `${API_BASE_URL}/api/download/docx`
        : `${API_BASE_URL}/api/download/pdf`;

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token && { Authorization: `Bearer ${token}` }),
        },
        body: JSON.stringify({
          content: output,
          title: 'Research Report'
        }),
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({ detail: `Failed to generate ${format.toUpperCase()}` }));
        throw new Error(error.detail || `Failed to generate ${format.toUpperCase()}`);
      }

      // Download the file
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `report.${format}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      actions.addToast({
        type: 'success',
        message: `${format.toUpperCase()} downloaded successfully!`,
      });
    } catch (error) {
      console.error('Download error:', error);
      actions.setError(error.message || `Failed to download ${format.toUpperCase()} file.`);
    }
  };

  return (
    <section className="report-section">
      <div className="section-container">
        <h2 className="section-title">Generate Research Report</h2>
        <p className="section-subtitle">Enter your research content and let AI generate a comprehensive report</p>

        <div className="report-layout">
          <div className="input-panel">
            <label htmlFor="report-input" className="panel-label">Input Content</label>
            <textarea
              id="report-input"
              className="input-textarea"
              placeholder="Enter your research topic, key points, or any content you want to include in the report..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              rows={15}
            />
            <button
              className="btn btn-primary btn-large"
              onClick={handleGenerate}
              disabled={isLoading || !input.trim()}
            >
              {isLoading ? (
                <>
                  <LoadingSpinner size="small" />
                  Generating...
                </>
              ) : (
                'Generate Report'
              )}
            </button>
          </div>

          <div className="output-panel">
            <div className="panel-header">
              <label className="panel-label">Generated Report</label>
              <div className="download-buttons">
                <button
                  className="btn btn-secondary btn-small"
                  onClick={() => handleDownload('docx')}
                  disabled={!canDownload}
                  title="Download as Word document"
                >
                  Download .docx
                </button>
                <button
                  className="btn btn-secondary btn-small"
                  onClick={() => handleDownload('pdf')}
                  disabled={!canDownload}
                  title="Download as PDF"
                >
                  Download .pdf
                </button>
              </div>
            </div>
            <div className="output-content">
              {isLoading ? (
                <div className="output-loading">
                  <LoadingSpinner text="Generating your report..." />
                </div>
              ) : output ? (
                <pre className="output-text">{output}</pre>
              ) : (
                <div className="output-placeholder">
                  <p>Your generated report will appear here...</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default Report;

