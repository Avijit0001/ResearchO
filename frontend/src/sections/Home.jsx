import { Link } from 'react-router-dom';
import './Home.css';

function Home() {
  return (
    <section className="home-section">
      <div className="hero-banner">
        <div className="hero-content">
          <h1 className="hero-tagline">
            <span className="text-gradient">Research</span>
            <span>Reimagined</span>
          </h1>
          <p className="hero-subtitle">
            Experience the future of academic work with our AI-powered suite.
            Generate reports, review literature, and chat with your data in seconds.
          </p>
          <Link to="/report" className="btn btn-primary">
            Start Researching
          </Link>
        </div>
      </div>

      <div className="features-container">
        {/* Card 1: Report Generation */}
        <div className="feature-card">
          <div className="feature-content">
            <div className="feature-icon">📝</div>
            <h3 className="feature-title">Smart Reports</h3>
            <p className="feature-description">
              Transform raw ideas into structured, professional reports instantly.
              Perfect for quick drafts and formal documentation.
            </p>
            <Link to="/report" className="btn btn-secondary">
              Generate Report
            </Link>
          </div>
        </div>

        {/* Card 2: Literature Review */}
        <div className="feature-card">
          <div className="feature-content">
            <div className="feature-icon">📚</div>
            <h3 className="feature-title">Deep Review</h3>
            <p className="feature-description">
              Analyze hundreds of papers at once. Extract key insights, methodologies, and gaps automatically.
            </p>
            <Link to="/review" className="btn btn-secondary">
              Start Review
            </Link>
          </div>
        </div>

        {/* Card 3: RAG */}
        <div className="feature-card">
          <div className="feature-content">
            <div className="feature-icon">🧠</div>
            <h3 className="feature-title">Interactive RAG</h3>
            <p className="feature-description">
              Chat with your PDF documents. Ask complex questions and get cited answers directly from your source material.
            </p>
            <Link to="/rag" className="btn btn-secondary">
              Chat with Files
            </Link>
          </div>
        </div>

        {/* Card 4: PPTX (Wide) */}
        <div className="feature-card">
          <div className="feature-content">
            <div className="feature-icon">📊</div>
            <h3 className="feature-title">Instant Presentation</h3>
            <p className="feature-description">
              Turn your research paper into a professional PowerPoint presentation in seconds.
              Our AI extracts key points, creates slides, and formats everything for you.
            </p>
            <Link to="/pptx" className="btn btn-secondary">
              Generate PPTX
            </Link>
          </div>
          <div className="feature-visual">
            <svg width="200" height="200" viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg">
              <rect x="40" y="40" width="120" height="90" rx="8" stroke="rgba(255,255,255,0.2)" strokeWidth="2" />
              <rect x="50" y="50" width="100" height="70" fill="rgba(255,255,255,0.05)" />
              <path d="M60 150H140" stroke="rgba(255,255,255,0.2)" strokeWidth="2" />
              <path d="M100 130V150" stroke="rgba(255,255,255,0.2)" strokeWidth="2" />
              <circle cx="100" cy="85" r="20" stroke="rgba(255,255,255,0.2)" strokeWidth="2" />
            </svg>
          </div>
        </div>
      </div>
    </section>
  );
}

export default Home;

