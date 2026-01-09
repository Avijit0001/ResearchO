# Researcho Frontend

A modern React-based frontend for the Researcho AI-powered research assistant application.

## 🚀 Features

### 1. **Quick Report Generation**
Generate detailed technical reports on any topic with AI assistance. Reports include:
- Title and Abstract
- Introduction and Background
- Methodology and Analysis
- Conclusions with Citations

### 2. **Literature Review**
Search ArXiv for academic papers and generate comprehensive literature reviews with:
- Automatic paper discovery
- Synthesized summaries
- Research gap identification

### 3. **RAG Chat Interface**
Upload multiple PDF/DOCX documents and chat with your research materials:
- Multi-document support
- Context-aware responses
- Real-time WebSocket chat

### 4. **Presentation Generator**
Create PowerPoint presentations from research papers:
- Automatic slide generation
- Editable preview
- Direct download

## 🛠️ Tech Stack

- **React 19** - Modern UI library
- **React Router v7** - Client-side routing
- **Vite 7** - Fast build tool and dev server
- **Vanilla CSS** - Custom styling with modern design tokens

## 📦 Installation

### Prerequisites

- Node.js 18+ installed
- npm or yarn package manager
- Backend API running (see backend README)

### Setup

1. **Clone the repository and navigate to frontend:**

```bash
cd frontend
```

2. **Install dependencies:**

```bash
npm install
```

3. **Configure environment variables:**

```bash
# Copy the example file
cp .env.example .env

# Edit .env to set your backend API URL
VITE_API_URL=http://localhost:8000
```

## 🏃 Running the Application

### Development Mode

```bash
npm run dev
```

The application will be available at `http://localhost:5173`

### Production Build

```bash
npm run build
npm run preview
```

## 📁 Project Structure

```
frontend/
├── public/
│   └── researcho.png      # Application favicon
├── src/
│   ├── assets/            # Static assets
│   ├── components/        # Reusable UI components
│   │   ├── Header.jsx     # Navigation header
│   │   ├── LoadingSpinner.jsx
│   │   ├── Toast.jsx      # Notification component
│   │   └── ToastContainer.jsx
│   ├── contexts/          # React context providers
│   │   └── AppContext.jsx # Global app state
│   ├── hooks/             # Custom React hooks
│   ├── sections/          # Page components
│   │   ├── Home.jsx       # Landing page
│   │   ├── Report.jsx     # Report generation
│   │   ├── Review.jsx     # Literature review
│   │   ├── RAG.jsx        # Document chat
│   │   └── PPTX.jsx       # Presentation generator
│   ├── App.jsx            # Main app component
│   ├── App.css            # App-level styles
│   ├── index.css          # Global styles
│   └── main.jsx           # Application entry point
├── index.html             # HTML template
├── package.json           # Dependencies and scripts
├── vite.config.js         # Vite configuration
└── eslint.config.js       # ESLint configuration
```

## 🎨 UI Features

- **Responsive Design** - Works on desktop and mobile devices
- **Dark Mode Ready** - Modern color scheme with dark mode support
- **Toast Notifications** - User-friendly feedback system
- **Loading States** - Smooth loading indicators
- **Gradient Accents** - Beautiful blue-to-cyan gradients

## 🔗 API Integration

The frontend communicates with the FastAPI backend via:

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/generate/report` | POST | Generate technical reports |
| `/api/generate/review` | POST | Generate literature reviews |
| `/api/upload/pdf` | POST | Upload documents for RAG |
| `/api/chat` | POST | Chat with documents |
| `/api/chat/ws` | WebSocket | Real-time chat |
| `/api/generate/pptx` | POST | Generate presentations |
| `/api/pptx/download/{id}` | GET | Download PPTX files |

## 📝 Available Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start development server |
| `npm run build` | Build for production |
| `npm run preview` | Preview production build |
| `npm run lint` | Run ESLint checks |

## 🔧 Configuration

### Vite Config (`vite.config.js`)

The Vite configuration includes:
- React plugin for JSX support
- Hot Module Replacement (HMR)
- Optimized production builds

### ESLint Config (`eslint.config.js`)

Configured with:
- React Hooks rules
- React Refresh rules
- Standard JavaScript rules

## 🌐 Browser Support

- Chrome 90+
- Firefox 90+
- Safari 14+
- Edge 90+

## 📄 License

MIT License

---

**Part of the Researcho Project** - AI-powered research assistance made simple.
