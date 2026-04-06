import { useState } from 'react';
import './App.css';
import { Home } from './components/Home';
import { Camera } from './components/Camera';
import { Loading } from './components/Loading';
import { Result } from './components/Result';
import type { AppState, AppData } from './types';

function App() {
  const [appState, setAppState] = useState<AppState>('HOME');
  const [appData, setAppData] = useState<AppData>({
    name: '',
    imageBlob: null,
    finalImageUri: null,
  });

  const goHome = () => setAppState('HOME');

  return (
    <div className={`app-container ${appState === 'CAMERA' ? 'camera-mode' : ''}`}>
      {appState === 'HOME' && (
        <Home 
          data={appData} 
          setData={setAppData} 
          onNext={() => setAppState('CAMERA')} 
        />
      )}
      {appState === 'CAMERA' && (
        <Camera 
          data={appData} 
          setData={setAppData} 
          onNext={() => setAppState('LOADING')} 
          onBack={goHome} 
        />
      )}
      {appState === 'LOADING' && (
        <Loading 
          data={appData} 
          setData={setAppData} 
          onNext={() => setAppState('RESULT')} 
          onError={() => setAppState('CAMERA')}
        />
      )}
      {appState === 'RESULT' && (
        <Result 
          data={appData} 
          onRetake={goHome} 
        />
      )}
    </div>
  );
}

export default App;
