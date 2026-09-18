import { HashRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Menu from './components/Menu';
import Admin from './components/Admin';
import Footer from './components/Footer';
import { Toaster } from 'sonner';

function App() {
  return (
    <Router>
      <div className="min-h-screen flex flex-col relative overflow-x-hidden">
        <Toaster position="top-right" richColors />
        {/* Persistent Background Layering */}
        <div className="fixed inset-0 z-[-3] bg-primary" />
        <div 
          className="fixed inset-0 z-[-2] pointer-events-none opacity-95"
          style={{ 
            backgroundImage: 'url("https://i.ibb.co/ZZ3fqqq/1776116064918.png")',
            backgroundSize: 'cover',
            backgroundPosition: 'center top',
          }}
        />
        {/* Consistent Subtle Glass Overlay - Reveals background image uniformly without blurring content/footer */}
        <div 
          className="fixed inset-0 z-[-1] pointer-events-none bg-primary/0 backdrop-blur-sm"
          style={{
            WebkitBackdropFilter: 'blur(4px)',
            transform: 'translate3d(0, 0, 0)',
            WebkitTransform: 'translate3d(0, 0, 0)',
          }}
        />

        <main className="flex-1 relative z-20">
          <Routes>
            <Route path="/" element={<Navigate to="/order/raizz" replace />} />
            <Route path="/order/:slug" element={<Menu />} />
            <Route path="/admin" element={<Admin />} />
          </Routes>
        </main>

        <Footer className="relative z-10 mt-auto" />
      </div>
    </Router>
  );
}

export default App;
