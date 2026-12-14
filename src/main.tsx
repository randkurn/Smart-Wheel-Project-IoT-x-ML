import React from 'react';
import ReactDOM from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import App from './App';
import { startDataSource } from './data';
import '@fontsource-variable/alexandria';
import './styles/global.css';

startDataSource();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {/* HashRouter: GitHub Pages tidak punya fallback SPA, jadi rute disimpan di #/... */}
    <HashRouter>
      <App />
    </HashRouter>
  </React.StrictMode>,
);
