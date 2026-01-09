import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { AppProvider } from './contexts/AppContext';
import Header from './components/Header';
import ToastContainer from './components/ToastContainer';
import Home from './sections/Home';
import Report from './sections/Report';
import Review from './sections/Review';
import RAG from './sections/RAG';
import PPTX from './sections/PPTX';
import './App.css';

function App() {
  return (
    <AppProvider>
      <Router>
        <div className="app">
          <Header />
          <main className="main-content">
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/report" element={<Report />} />
              <Route path="/review" element={<Review />} />
              <Route path="/rag" element={<RAG />} />
              <Route path="/pptx" element={<PPTX />} />
            </Routes>
          </main>
          <ToastContainer />
        </div>
      </Router>
    </AppProvider>
  );
}

export default App;
