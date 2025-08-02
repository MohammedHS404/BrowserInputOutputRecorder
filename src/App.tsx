import { useState, useEffect, useRef } from 'react'
import './App.css'
import testAudio from './data/videoplayback.m4a'

interface Recording {
  id: string;
  blob: Blob;
  url: string;
  filename: string;
  source: 'microphone' | 'speaker';
}

function App() {
  const [hasMicrophone, setHasMicrophone] = useState(false);
  const [hasSpeaker, setHasSpeaker] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSource, setRecordingSource] = useState<'microphone' | 'speaker' | null>(null);
  const [recordings, setRecordings] = useState<Recording[]>([]);
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    // Check if MediaRecorder is supported
    if (!('MediaRecorder' in window)) {
      setError("Sorry, your browser doesn't support the MediaRecorder API, so this demo will not work.");
    }
  }, []);

  const getMicrophone = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: false
      });

      streamRef.current = stream;
      const mimeType = 'audio/webm';
      chunksRef.current = [];

      const recorder = new MediaRecorder(stream, { mimeType });

      recorder.addEventListener('dataavailable', (event) => {
        if (typeof event.data === 'undefined') return;
        if (event.data.size === 0) return;
        chunksRef.current.push(event.data);
      });

      recorder.addEventListener('stop', () => {
        const recording = new Blob(chunksRef.current, {
          type: mimeType
        });
        saveRecording(recording, 'microphone');
        chunksRef.current = [];
      });

      mediaRecorderRef.current = recorder;
      setHasMicrophone(true);
      setRecordingSource('microphone');
      setError(null);
    } catch (err) {
      setError('You denied access to the microphone so this demo will not work.');
    }
  };

  const getSpeaker = async () => {
    try {
      // Check if getDisplayMedia is supported
      if (!navigator.mediaDevices.getDisplayMedia) {
        setError('Screen capture is not supported in this browser.');
        return;
      }

      console.log('Requesting display media for speaker recording...');

      // Request both video and audio, with preference for current tab
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: true,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ...({ preferCurrentTab: true } as any)
      });

      console.log('Display media stream:', stream);

      // Create a new MediaStream for audio only
      const audioStream = new MediaStream();

      // Add only audio tracks to the new stream
      stream.getAudioTracks().forEach(track => {
        audioStream.addTrack(track);
      });

      // Stop and remove video tracks since we only need audio
      stream.getVideoTracks().forEach(track => {
        track.stop();
      });

      console.log('Audio-only stream created:', audioStream);

      streamRef.current = audioStream;
      const mimeType = 'audio/webm';
      chunksRef.current = [];

      const recorder = new MediaRecorder(audioStream, { mimeType });

      console.log('MediaRecorder created:', recorder);

      recorder.addEventListener('dataavailable', (event) => {
        console.log('Data available:', event.data);
        if (typeof event.data === 'undefined') return;
        if (event.data.size === 0) return;
        console.log('Pushing data to chunks:', event.data);
        chunksRef.current.push(event.data);
      });

      recorder.addEventListener('stop', () => {
        console.log('Recording stopped, processing chunks:', chunksRef.current);
        const recording = new Blob(chunksRef.current, {
          type: mimeType
        });
        saveRecording(recording, 'speaker');
        chunksRef.current = [];
      });

      mediaRecorderRef.current = recorder;
      setHasSpeaker(true);
      setRecordingSource('speaker');
      setError(null);
    } catch (err) {
      console.error('Speaker recording error:', err);
      setError('You denied access to screen capture so speaker recording will not work.');
    }
  };

  const toggleRecording = () => {
    if (!mediaRecorderRef.current) return;

    if (mediaRecorderRef.current.state === 'inactive') {
      mediaRecorderRef.current.start();
      setIsRecording(true);
    } else {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const resetRecording = () => {
    // Stop current recording if active
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }

    // Stop current stream
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
    }

    // Reset states
    setHasMicrophone(false);
    setHasSpeaker(false);
    setIsRecording(false);
    setRecordingSource(null);
    mediaRecorderRef.current = null;
    streamRef.current = null;
  };

  const saveRecording = (blob: Blob, source: 'microphone' | 'speaker') => {
    const blobUrl = URL.createObjectURL(blob);
    const now = new Date();
    const sourcePrefix = source === 'microphone' ? 'mic' : 'speaker';
    const filename = `${sourcePrefix}-recording-${now.getFullYear()}-${(now.getMonth() + 1)
      .toString()
      .padStart(2, '0')}-${now
        .getDate()
        .toString()
        .padStart(2, '0')}--${now
          .getHours()
          .toString()
          .padStart(2, '0')}-${now
            .getMinutes()
            .toString()
            .padStart(2, '0')}-${now
              .getSeconds()
              .toString()
              .padStart(2, '0')}.webm`;

    const recording: Recording = {
      id: crypto.randomUUID(),
      blob,
      url: blobUrl,
      filename,
      source
    };

    setRecordings(prev => [...prev, recording]);
  };

  // Clean up URLs when component unmounts
  useEffect(() => {
    return () => {
      recordings.forEach(recording => {
        URL.revokeObjectURL(recording.url);
      });
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
    };
  }, [recordings]);

  if (error) {
    return (
      <div className="app">
        <header>
          <h1>Web Recorder</h1>
        </header>
        <main>
          <div className="error">
            <p>{error}</p>
          </div>
        </main>
        <footer>
          <p>
            Built with 🎤 by <a href="https://twitter.com/philnash">philnash</a>
          </p>
        </footer>
      </div>
    );
  }

  return (
    <div className="app">
      <header>
        <h1>Web Recorder</h1>
      </header>
      <main>
        <div className="test-audio-section">
          <h3>🔊 Test Audio for Speaker Recording</h3>
          <p>
            <strong>How to test:</strong><br />
            1. Play this audio file<br />
            2. Click "🔊 Get Speaker Audio" below<br />
            3. Select "Share tab audio" or "Share entire screen" in the permission dialog<br />
            4. Click "Record" to start recording the speaker audio
          </p>
          <audio controls src={testAudio}>
            Your browser does not support the audio element.
          </audio>
        </div>

        <div className="controls">
          {!hasMicrophone && !hasSpeaker ? (
            <div className="source-buttons">
              <button type="button" onClick={getMicrophone}>
                🎤 Get Microphone
              </button>
              <button type="button" onClick={getSpeaker}>
                🔊 Get Speaker Audio
              </button>
            </div>
          ) : (
            <div className="recording-controls">
              <p>Recording from: {recordingSource === 'microphone' ? '🎤 Microphone' : '🔊 Speaker Audio'}</p>
              <button type="button" onClick={toggleRecording}>
                {isRecording ? 'Stop' : 'Record'}
              </button>
              <button type="button" onClick={resetRecording} className="reset-btn">
                Change Source
              </button>
            </div>
          )}
        </div>
        <ul id="recordings">
          {recordings.map(recording => (
            <li key={recording.id}>
              <div className="recording-info">
                <span className="source-icon">
                  {recording.source === 'microphone' ? '🎤' : '🔊'}
                </span>
                <span className="source-label">
                  {recording.source === 'microphone' ? 'Microphone' : 'Speaker Audio'}
                </span>
              </div>
              <audio src={recording.url} controls />
              <a href={recording.url} download={recording.filename}>
                Download
              </a>
            </li>
          ))}
        </ul>
      </main>
      <footer>
        <p>
          Built with 🎤 by <a href="https://twitter.com/philnash">philnash</a>
        </p>
      </footer>
    </div>
  )
}

export default App
