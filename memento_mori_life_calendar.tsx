import React, { useState, useEffect, useMemo } from 'react';

// --- Constants & Utilities ---

const LIFESPAN_YEARS = 80;
const WEEKS_PER_YEAR = 52;
const TOTAL_WEEKS = LIFESPAN_YEARS * WEEKS_PER_YEAR;
const STORAGE_KEY_USER_DATA = 'mementoMoriUserData';
const STORAGE_KEY_REFLECTIONS = 'mementoMoriReflections';
const STORAGE_KEY_WEEK_NOTES = 'mementoMoriWeekNotes';

// --- Gemini API Utility ---
const generateGeminiContent = async (prompt, systemInstruction = "") => {
  const apiKey = ""; // API key is populated at runtime by the environment
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`;
  const payload = {
    contents: [{ parts: [{ text: prompt }] }],
  };
  if (systemInstruction) {
    payload.systemInstruction = { parts: [{ text: systemInstruction }] };
  }

  const delays = [1000, 2000, 4000, 8000, 16000];
  for (let attempt = 0; attempt <= delays.length; attempt++) {
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
      const data = await response.json();
      return data.candidates?.[0]?.content?.parts?.[0]?.text || '';
    } catch (error) {
      if (attempt === delays.length) {
        console.error("Gemini API failed:", error);
        return "The oracle is silent right now. Please try again later.";
      }
      await new Promise(r => setTimeout(r, delays[attempt]));
    }
  }
};

// Helper to calculate life statistics
const calculateLifeStats = (birthDateString) => {
  if (!birthDateString) return null;

  const birthDate = new Date(birthDateString);
  const now = new Date();

  // Calculate age in years
  let age = now.getFullYear() - birthDate.getFullYear();
  const m = now.getMonth() - birthDate.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < birthDate.getDate())) {
    age--;
  }

  // Calculate total weeks lived accurately
  const oneWeekInMillis = 1000 * 60 * 60 * 24 * 7;
  const weeksLived = Math.floor((now - birthDate) / oneWeekInMillis);

  // Ensure weeksLived is within bounds
  const constrainedWeeksLived = Math.max(0, Math.min(weeksLived, TOTAL_WEEKS));

  const weeksRemaining = TOTAL_WEEKS - constrainedWeeksLived;
  const percentage = (constrainedWeeksLived / TOTAL_WEEKS) * 100;

  // Current week index is the same as weeks lived (0-indexed)
  const currentWeekIndex = constrainedWeeksLived;

  return {
    age,
    weeksLived: constrainedWeeksLived,
    weeksRemaining,
    totalWeeks: TOTAL_WEEKS,
    percentage: percentage.toFixed(1),
    currentWeekIndex,
  };
};

const getWeekDateRange = (birthDateString, weekIndex) => {
  if (!birthDateString) return '';
  // Parse birthdate safely in local time to avoid timezone offset issues
  const [year, month, day] = birthDateString.split('-');
  const birthDate = new Date(year, month - 1, day);

  const startDate = new Date(birthDate.getTime() + weekIndex * 7 * 24 * 60 * 60 * 1000);
  const endDate = new Date(startDate.getTime() + 6 * 24 * 60 * 60 * 1000);

  const startMonth = startDate.toLocaleString('default', { month: 'long' });
  const startDay = startDate.getDate();
  const startYear = startDate.getFullYear();

  const endMonth = endDate.toLocaleString('default', { month: 'long' });
  const endDay = endDate.getDate();
  const endYear = endDate.getFullYear();

  if (startYear === endYear) {
    if (startMonth === endMonth) {
      return `${startMonth} ${startDay}-${endDay}, ${startYear}`;
    } else {
      return `${startMonth} ${startDay} - ${endMonth} ${endDay}, ${startYear}`;
    }
  } else {
    return `${startMonth} ${startDay}, ${startYear} - ${endMonth} ${endDay}, ${endYear}`;
  }
};

// --- Components ---

// 1. Entry Form Component
const LifeForm = ({ onSubmit }) => {
  const [name, setName] = useState('');
  const [birthDate, setBirthDate] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (name && birthDate) {
      onSubmit({ name, birthDate });
    }
  };

  return (
    <div className="form-container animated-fade-in">
      <h1 className="title serif">MEMENTO MORI</h1>
      <p className="subtitle serif">Remember that you will die.</p>
      <p className="supporting-text serif">Each week is a square. Make them count.</p>

      <form onSubmit={handleSubmit}>
        <div className="input-group">
          <label htmlFor="name" className="monospace">Name</label>
          <input
            type="text"
            id="name"
            className="monospace"
            placeholder="Your name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>
        <div className="input-group">
          <label htmlFor="birthDate" className="monospace">Birth date</label>
          <input
            type="date"
            id="birthDate"
            className="monospace"
            value={birthDate}
            onChange={(e) => setBirthDate(e.target.value)}
            required
          />
        </div>
        <button type="submit" className="monospace">See my life</button>
      </form>
    </div>
  );
};


// 2. Life Calendar Component
const LifeCalendar = ({ userData, onWeekClick, weekNotes }) => {
  const stats = useMemo(() => calculateLifeStats(userData.birthDate), [userData.birthDate]);

  if (!stats) return null;

  // Generate grid cells
  const gridCells = [];
  for (let i = 0; i < TOTAL_WEEKS; i++) {
    let cellClass = 'week-cell';
    if (i < stats.currentWeekIndex) {
      cellClass += ' past';
    } else if (i === stats.currentWeekIndex) {
      cellClass += ' current';
    } else {
      cellClass += ' future';
    }

    const weekNoteData = weekNotes ? weekNotes[i] : null;
    const hasNote = Array.isArray(weekNoteData) && weekNoteData.some(n => n && n.text && n.text.trim() !== '');
    if (hasNote) {
      cellClass += ' has-note';
    }

    const dateRange = getWeekDateRange(userData.birthDate, i);

    gridCells.push(
      <div 
        key={i} 
        className={cellClass} 
        title={`Week ${i + 1} (${dateRange})${hasNote ? ' - Has Note' : ''}`}
        onClick={() => onWeekClick(i)}
      ></div>
    );
  }

  return (
    <div className="calendar-container animated-fade-in">
      <h2 className="calendar-title serif">{userData.name}'s Life Calendar</h2>

      <div className="summary-metrics monospace">
        <div className="metric">
          <span className="metric-value">{stats.age}</span>
          <span className="metric-label">Years Old</span>
        </div>
        <div className="metric">
          <span className="metric-value">{stats.weeksLived.toLocaleString()}</span>
          <span className="metric-label">Weeks Lived</span>
        </div>
        <div className="metric">
          <span className="metric-value">{stats.weeksRemaining.toLocaleString()}</span>
          <span className="metric-label">Weeks Left</span>
        </div>
        <div className="metric">
          <span className="metric-value">{stats.percentage}%</span>
          <span className="metric-label">Elapsed</span>
        </div>
      </div>

      <div className="life-grid">
        {gridCells}
      </div>
      <p className="grid-caption monospace">80 Years x 52 Weeks</p>
    </div>
  );
};


// 3. Reflection Panel Component
const ReflectionPanel = ({ reflections, onReflectionChange, onGenerateLegacy, isGeneratingLegacy }) => {
  const handleChange = (key) => (e) => {
    onReflectionChange(key, e.target.value);
  };

  return (
    <div className="reflection-panel animated-fade-in">
      <div className="reflection-group">
        <label htmlFor="reflection-week" className="monospace">What matters most this week?</label>
        <textarea
          id="reflection-week"
          className="monospace"
          value={reflections.week || ''}
          onChange={handleChange('week')}
          rows={3}
        />
      </div>
      <div className="reflection-group">
        <label htmlFor="reflection-year" className="monospace">What must be completed this year?</label>
        <textarea
          id="reflection-year"
          className="monospace"
          value={reflections.year || ''}
          onChange={handleChange('year')}
          rows={3}
        />
      </div>
      <div className="reflection-group">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
          <label htmlFor="reflection-legacy" className="monospace" style={{ marginBottom: 0 }}>What should your children remember about you?</label>
          <button 
            type="button" 
            className="monospace icon-btn" 
            onClick={onGenerateLegacy}
            disabled={isGeneratingLegacy}
            title="Synthesize from your locked diary entries"
            style={{ fontSize: '0.8rem', opacity: isGeneratingLegacy ? 0.5 : 1, textDecoration: 'underline' }}
          >
            {isGeneratingLegacy ? '✨ Distilling...' : '✨ Distill from Diary'}
          </button>
        </div>
        <textarea
          id="reflection-legacy"
          className="monospace"
          value={reflections.legacy || ''}
          onChange={handleChange('legacy')}
          rows={3}
        />
      </div>
    </div>
  );
};


// --- Main App Component ---
export default function App() {
  const [userData, setUserData] = useState(null);
  const [reflections, setReflections] = useState({ week: '', year: '', legacy: '' });
  const [weekNotes, setWeekNotes] = useState({});
  const [selectedWeek, setSelectedWeek] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isGeneratingLegacy, setIsGeneratingLegacy] = useState(false);
  const [isGeneratingInsight, setIsGeneratingInsight] = useState(false);

  // Load data from localStorage on mount
  useEffect(() => {
    const storedUser = localStorage.getItem(STORAGE_KEY_USER_DATA);
    const storedReflections = localStorage.getItem(STORAGE_KEY_REFLECTIONS);
    const storedWeekNotes = localStorage.getItem(STORAGE_KEY_WEEK_NOTES);

    if (storedUser) {
      try {
        setUserData(JSON.parse(storedUser));
      } catch (error) {
        console.error("Failed to parse user data:", error);
        localStorage.removeItem(STORAGE_KEY_USER_DATA);
      }
    }
    if (storedReflections) {
      try {
        setReflections(JSON.parse(storedReflections));
      } catch (error) {
        console.error("Failed to parse reflections:", error);
        localStorage.removeItem(STORAGE_KEY_REFLECTIONS);
      }
    }
    if (storedWeekNotes) {
      try {
        const parsed = JSON.parse(storedWeekNotes);
        const migrated = {};
        for (const key in parsed) {
          if (typeof parsed[key] === 'string') {
            migrated[key] = [{
              id: Date.now().toString() + Math.random().toString(36).substring(2, 11),
              text: parsed[key],
              locked: false,
              date: new Date().toISOString()
            }];
          } else {
            migrated[key] = parsed[key];
          }
        }
        setWeekNotes(migrated);
      } catch (error) {
        console.error("Failed to parse week notes:", error);
        localStorage.removeItem(STORAGE_KEY_WEEK_NOTES);
      }
    }
    setIsLoading(false);
  }, []);

  // Save data to localStorage when it changes
  useEffect(() => {
    if (userData) {
      localStorage.setItem(STORAGE_KEY_USER_DATA, JSON.stringify(userData));
    } else {
      localStorage.removeItem(STORAGE_KEY_USER_DATA);
    }
  }, [userData]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY_REFLECTIONS, JSON.stringify(reflections));
  }, [reflections]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY_WEEK_NOTES, JSON.stringify(weekNotes));
  }, [weekNotes]);

  const handleFormSubmit = (data) => {
    setUserData(data);
  };

  const handleReflectionChange = (key, value) => {
    setReflections((prev) => ({ ...prev, [key]: value }));
  };

  const handleWeekClick = (index) => {
    setSelectedWeek(index);
    // Auto-add an empty note if none exist to make journaling instant
    setWeekNotes(prev => {
      const existingNotes = prev[index] || [];
      if (existingNotes.length === 0) {
        const newNote = {
          id: Date.now().toString() + Math.random().toString(36).substring(2, 11),
          text: '',
          locked: false,
          date: new Date().toISOString()
        };
        return { ...prev, [index]: [newNote] };
      }
      return prev;
    });
  };

  const handleAddNote = (weekIndex) => {
    setWeekNotes(prev => {
      const existingNotes = prev[weekIndex] || [];
      const newNote = {
        id: Date.now().toString() + Math.random().toString(36).substring(2, 11),
        text: '',
        locked: false,
        date: new Date().toISOString()
      };
      return { ...prev, [weekIndex]: [...existingNotes, newNote] };
    });
  };

  const handleEditNote = (weekIndex, noteId, newText) => {
    setWeekNotes(prev => {
      const existingNotes = prev[weekIndex] || [];
      const updatedNotes = existingNotes.map(n => 
        n.id === noteId ? { ...n, text: newText } : n
      );
      return { ...prev, [weekIndex]: updatedNotes };
    });
  };

  const handleToggleLock = (weekIndex, noteId) => {
    setWeekNotes(prev => {
      const existingNotes = prev[weekIndex] || [];
      const updatedNotes = existingNotes.map(n => 
        n.id === noteId ? { ...n, locked: !n.locked } : n
      );
      return { ...prev, [weekIndex]: updatedNotes };
    });
  };

  const handleDeleteNote = (weekIndex, noteId) => {
    if (!window.confirm("Delete this entry?")) return;
    setWeekNotes(prev => {
      const existingNotes = prev[weekIndex] || [];
      const updatedNotes = existingNotes.filter(n => n.id !== noteId);
      return { ...prev, [weekIndex]: updatedNotes };
    });
  };

  const handleGenerateStoicInsight = async (weekIndex) => {
    const notes = weekNotes[weekIndex] || [];
    const textToAnalyze = notes.map(n => n.text).join('\n\n');
    
    if (!textToAnalyze.trim()) return;

    setIsGeneratingInsight(true);
    const prompt = `The user is writing in their "Memento Mori" life calendar for a specific week. Here are their entries for this week:\n\n${textToAnalyze}\n\nProvide a short (2-3 sentences maximum) Stoic reflection, observation, or piece of gentle advice based on these entries. Keep the tone reflective, minimalist, grounded, and aligned with Memento Mori.`;
    const systemInstruction = "You are a wise, minimalist Stoic philosopher reflecting on a user's life diary.";
    
    const insight = await generateGeminiContent(prompt, systemInstruction);
    
    if (insight) {
      setWeekNotes(prev => {
        const existingNotes = prev[weekIndex] || [];
        const newNote = {
          id: Date.now().toString() + Math.random().toString(36).substring(2, 11),
          text: "✨ Stoic Insight:\n" + insight,
          locked: true, // Auto-lock insights
          date: new Date().toISOString()
        };
        return { ...prev, [weekIndex]: [...existingNotes, newNote] };
      });
    }
    setIsGeneratingInsight(false);
  };

  const handleGenerateLegacy = async () => {
    setIsGeneratingLegacy(true);
    // Gather all locked notes across all weeks
    let allLockedNotes = [];
    Object.values(weekNotes).forEach(week => {
      week.forEach(note => {
        if (note.locked && note.text.trim() && !note.text.startsWith("✨ Stoic Insight:")) {
          allLockedNotes.push(note.text);
        }
      });
    });

    if (allLockedNotes.length === 0) {
      setReflections(prev => ({ ...prev, legacy: "No locked diary entries found. Please lock some meaningful entries in your calendar first so the oracle can synthesize your legacy." }));
      setIsGeneratingLegacy(false);
      return;
    }

    const prompt = `Here are the most significant diary entries (locked memories) from the user's life calendar:\n\n${allLockedNotes.join('\n\n')}\n\nBased on these memories, draft a short, poignant paragraph answering the prompt: "What should your children remember about you?". Write it from the first-person perspective ("I hope they remember..."). Keep it minimalist, beautiful, and deeply reflective.`;
    const systemInstruction = "You are helping a user synthesize their life's legacy from their diary entries. Maintain a sincere, grounded, and emotionally resonant tone.";

    const generatedLegacy = await generateGeminiContent(prompt, systemInstruction);
    
    if (generatedLegacy) {
      setReflections(prev => ({ ...prev, legacy: generatedLegacy }));
    }
    setIsGeneratingLegacy(false);
  };

  const handleCloseModal = () => {
    setSelectedWeek(null);
  };

  const handleReset = (e) => {
    e.preventDefault();
    if (window.confirm("Are you sure you want to reset and clear all data?")) {
      setUserData(null);
      setReflections({ week: '', year: '', legacy: '' });
      setWeekNotes({});
      localStorage.removeItem(STORAGE_KEY_USER_DATA);
      localStorage.removeItem(STORAGE_KEY_REFLECTIONS);
      localStorage.removeItem(STORAGE_KEY_WEEK_NOTES);
    }
  };

  if (isLoading) {
    return <div className="loading-screen">Loading...</div>;
  }

  return (
    <div className="app-container">
      <style>{`
        /* --- CSS Variables --- */
        :root {
          --bg-color: #f4f1e8;
          --text-color: #1f1f1f;
          --accent-color: #333333;
          --border-color: #ccc;
          --font-serif: 'Georgia', 'Times New Roman', serif;
          --font-mono: 'Courier New', Courier, monospace;
          --cell-size: 8px;
          --cell-gap: 3px;
        }

        /* --- Global Resets & Styles --- */
        body {
          margin: 0;
          padding: 0;
          background-color: var(--bg-color);
          color: var(--text-color);
          font-family: var(--font-mono);
          -webkit-font-smoothing: antialiased;
          -moz-osx-font-smoothing: grayscale;
        }

        .app-container {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          min-height: 100vh;
          padding: 20px;
          box-sizing: border-box;
        }

        .serif { font-family: var(--font-serif); }
        .monospace { font-family: var(--font-mono); }

        .animated-fade-in {
          animation: fadeIn 0.6s ease-in-out;
        }

        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }

        /* --- Form Styles --- */
        .form-container {
          text-align: center;
          max-width: 450px;
          width: 100%;
          padding: 40px;
        }

        .title {
          font-size: 1.8rem;
          letter-spacing: 0.3em;
          margin-bottom: 0.5rem;
          color: var(--accent-color);
          text-transform: uppercase;
        }

        .subtitle {
          font-size: 1.2rem;
          margin-bottom: 0.5rem;
        }

        .supporting-text {
          font-size: 1rem;
          color: #666;
          margin-bottom: 2.5rem;
        }

        .input-group {
          margin-bottom: 1.5rem;
          text-align: left;
        }

        .input-group label {
          display: block;
          margin-bottom: 0.5rem;
          font-size: 0.9rem;
          font-weight: bold;
          color: var(--accent-color);
        }

        .input-group input {
          width: 100%;
          padding: 12px;
          border: 1px solid var(--border-color);
          background-color: transparent;
          font-family: var(--font-mono);
          font-size: 1rem;
          color: var(--text-color);
          box-sizing: border-box;
          border-radius: 0; /* Sharper corners for minimalist look */
          transition: border-color 0.2s;
        }
        .input-group input:focus {
          outline: none;
          border-color: var(--accent-color);
        }

        button[type="submit"] {
          width: 100%;
          padding: 14px;
          background-color: var(--accent-color);
          color: var(--bg-color);
          border: none;
          font-family: var(--font-mono);
          font-size: 1rem;
          font-weight: bold;
          cursor: pointer;
          transition: background-color 0.2s, transform 0.1s;
          border-radius: 0;
        }

        button[type="submit"]:hover {
          background-color: #111;
        }
        button[type="submit"]:active {
            transform: scale(0.99);
        }


        /* --- Calendar Styles --- */
        .calendar-container {
          display: flex;
          flex-direction: column;
          align-items: center;
          max-width: 800px;
          width: 100%;
        }

        .calendar-title {
          font-size: 1.8rem;
          margin-bottom: 1.5rem;
          text-align: center;
        }

        .summary-metrics {
          display: flex;
          justify-content: space-around;
          width: 100%;
          margin-bottom: 2rem;
          padding: 15px 0;
          border-top: 1px solid #e0e0e0;
          border-bottom: 1px solid #e0e0e0;
        }

        .metric {
          display: flex;
          flex-direction: column;
          align-items: center;
        }

        .metric-value {
          font-size: 1.4rem;
          font-weight: bold;
          color: var(--accent-color);
        }

        .metric-label {
          font-size: 0.8rem;
          color: #666;
          margin-top: 4px;
        }

        .life-grid {
          display: grid;
          grid-template-columns: repeat(${WEEKS_PER_YEAR}, var(--cell-size));
          gap: var(--cell-gap);
          padding: 20px;
          background-color: #fff; /* Slightly brighter background for the grid */
          box-shadow: 0 2px 10px rgba(0,0,0,0.05);
          margin-bottom: 0.5rem;
        }

        .week-cell {
          width: var(--cell-size);
          height: var(--cell-size);
          box-sizing: border-box;
        }

        .week-cell.past {
          background-color: var(--accent-color);
        }

        .week-cell.future {
          border: 1px solid #ddd;
        }

        .week-cell.current {
          border: 2px solid var(--accent-color);
          background-color: transparent;
          transform: scale(1.2); /* Slight pop for current week */
        }

        /* Hover Effects */
        .week-cell:hover {
          cursor: pointer;
          transform: scale(1.3);
          box-shadow: 0 0 4px rgba(0,0,0,0.3);
          z-index: 10;
          position: relative;
        }

        .week-cell.has-note {
          position: relative;
        }

        .week-cell.has-note::after {
          content: '';
          position: absolute;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          width: 4px;
          height: 4px;
          background-color: var(--bg-color);
          border-radius: 50%;
        }

        .week-cell.future.has-note::after,
        .week-cell.current.has-note::after {
           background-color: var(--accent-color);
        }

        .grid-caption {
            font-size: 0.8rem;
            color: #888;
            margin-bottom: 2rem;
        }

        /* --- Reflection Styles --- */
        .reflection-panel {
          width: 100%;
          max-width: 600px;
          margin-top: 1rem;
        }

        .reflection-group {
          margin-bottom: 1.5rem;
        }

        .reflection-group label {
          display: block;
          margin-bottom: 0.5rem;
          font-size: 0.9rem;
          font-weight: bold;
          color: var(--accent-color);
        }

        .reflection-group textarea {
          width: 100%;
          padding: 12px;
          border: 1px solid var(--border-color);
          background-color: transparent;
          font-family: var(--font-mono);
          font-size: 0.9rem;
          color: var(--text-color);
          box-sizing: border-box;
          resize: vertical;
          border-radius: 0;
          transition: border-color 0.2s;
        }
        .reflection-group textarea:focus {
            outline: none;
            border-color: var(--accent-color);
        }


        /* --- Reset Link --- */
        .reset-link {
          margin-top: 2rem;
          font-size: 0.8rem;
          color: #888;
          text-decoration: none;
          border-bottom: 1px dotted #888;
          transition: color 0.2s, border-color 0.2s;
        }
        .reset-link:hover {
            color: var(--accent-color);
            border-color: var(--accent-color);
        }

        /* --- Modal Styles --- */
        .modal-overlay {
          position: fixed;
          top: 0;
          left: 0;
          width: 100vw;
          height: 100vh;
          background-color: rgba(0, 0, 0, 0.4);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 100;
          backdrop-filter: blur(2px);
        }

        .modal-content {
          background-color: var(--bg-color);
          padding: 30px;
          width: 90%;
          max-width: 500px;
          box-shadow: 0 10px 30px rgba(0,0,0,0.1);
          display: flex;
          flex-direction: column;
        }

        .notes-modal {
          max-height: 90vh;
        }

        .modal-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 10px;
        }

        .close-btn {
          font-size: 1.2rem;
        }

        .notes-list {
          flex: 1;
          overflow-y: auto;
          margin-bottom: 20px;
          padding-right: 5px;
        }

        .note-item {
          margin-bottom: 1rem;
          border: 1px solid var(--border-color);
          padding: 15px;
          background: #fff;
          transition: all 0.2s;
        }

        .note-item.is-locked {
          background: #e8e6df;
          border-color: #d0cdc4;
        }

        .note-meta {
          display: flex;
          justify-content: space-between;
          font-size: 0.75rem;
          color: #666;
          margin-bottom: 10px;
          align-items: center;
        }

        .note-actions {
          display: flex;
          gap: 10px;
        }

        .icon-btn {
          background: none !important;
          border: none !important;
          padding: 0 !important;
          cursor: pointer;
          opacity: 0.6;
          transition: opacity 0.2s;
          font-size: 1.1rem;
          color: var(--text-color);
        }

        .icon-btn:hover {
          opacity: 1;
        }

        .delete-btn {
          filter: grayscale(100%);
        }

        .delete-btn:hover {
          filter: none;
        }

        .note-item textarea {
          width: 100%;
          background: transparent;
          border: none;
          resize: vertical;
          font-family: var(--font-mono);
          font-size: 0.9rem;
          color: var(--text-color);
          min-height: 60px;
          padding: 0;
        }

        .note-item textarea:focus {
          outline: none;
        }

        .modal-content h3 {
          margin: 0 0 5px 0;
          font-size: 1.5rem;
          color: var(--accent-color);
        }

        .week-dates {
          font-size: 0.65em;
          font-family: var(--font-mono);
          font-weight: normal;
          color: #666;
        }

        .modal-subtitle {
          margin: 0;
          font-size: 0.8rem;
          color: #666;
        }

        .modal-actions {
          display: flex;
          gap: 10px;
          justify-content: flex-end;
          padding-top: 10px;
          border-top: 1px solid var(--border-color);
        }

        .modal-actions button {
          padding: 10px 20px;
          background-color: var(--accent-color);
          color: var(--bg-color);
          border: none;
          font-family: var(--font-mono);
          cursor: pointer;
          transition: opacity 0.2s;
        }

        .modal-actions button.secondary {
          background-color: transparent;
          color: var(--accent-color);
          border: 1px solid var(--accent-color);
        }

        .modal-actions button:hover {
          opacity: 0.8;
        }

        /* --- Responsive Adjustments --- */
        @media (max-width: 768px) {
            .life-grid {
                /* On smaller screens, reduce cell size or allow scrolling */
                grid-template-columns: repeat(${WEEKS_PER_YEAR / 2}, var(--cell-size)); /* Show half a year per row */
                overflow-x: auto; /* Add scrolling if needed */
                justify-content: start;
            }
            .app-container {
                padding: 10px;
            }
            .form-container {
                padding: 20px;
            }
            .summary-metrics {
                flex-wrap: wrap;
            }
            .metric {
                width: 45%;
                margin-bottom: 10px;
            }
        }
      `}</style>

      {!userData ? (
        <LifeForm onSubmit={handleFormSubmit} />
      ) : (
        <>
          <LifeCalendar 
            userData={userData} 
            onWeekClick={handleWeekClick} 
            weekNotes={weekNotes} 
          />
          <ReflectionPanel 
            reflections={reflections} 
            onReflectionChange={handleReflectionChange} 
            onGenerateLegacy={handleGenerateLegacy}
            isGeneratingLegacy={isGeneratingLegacy}
          />
          <a href="#" onClick={handleReset} className="reset-link monospace">Start over</a>
        </>
      )}

      {selectedWeek !== null && (
        <div className="modal-overlay animated-fade-in" onClick={handleCloseModal}>
          <div className="modal-content notes-modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3 className="serif">
                  Week {selectedWeek + 1} <span className="week-dates">({getWeekDateRange(userData.birthDate, selectedWeek)})</span>
                </h3>
                <p className="modal-subtitle monospace">
                   {selectedWeek < calculateLifeStats(userData.birthDate).currentWeekIndex ? "A week in the past" :
                    selectedWeek === calculateLifeStats(userData.birthDate).currentWeekIndex ? "This current week" : "A week in the future"}
                </p>
              </div>
              <button className="icon-btn close-btn monospace" onClick={handleCloseModal}>✕</button>
            </div>
            
            <div className="notes-list">
              {(weekNotes[selectedWeek] || []).map(note => (
                <div key={note.id} className={`note-item ${note.locked ? 'is-locked' : ''}`}>
                  <div className="note-meta monospace">
                    <span>{new Date(note.date).toLocaleDateString()} {new Date(note.date).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                    <div className="note-actions">
                      <button 
                        onClick={() => handleToggleLock(selectedWeek, note.id)}
                        className="icon-btn"
                        title={note.locked ? "Unlock Note" : "Lock Note"}
                      >
                        {note.locked ? '🔒' : '🔓'}
                      </button>
                      {!note.locked && (
                        <button 
                          onClick={() => handleDeleteNote(selectedWeek, note.id)}
                          className="icon-btn delete-btn"
                          title="Delete Note"
                        >
                          🗑️
                        </button>
                      )}
                    </div>
                  </div>
                  <textarea
                    className="monospace"
                    value={note.text}
                    onChange={(e) => handleEditNote(selectedWeek, note.id, e.target.value)}
                    placeholder="Write an entry..."
                    readOnly={note.locked}
                    rows={Math.max(3, note.text.split('\n').length)}
                  />
                </div>
              ))}
            </div>

            <div className="modal-actions" style={{ flexWrap: 'wrap' }}>
              <button
                className="monospace"
                onClick={() => handleAddNote(selectedWeek)}
              >
                + Add Another Entry
              </button>
              {(weekNotes[selectedWeek] || []).length > 0 && (
                <button
                  className="monospace"
                  onClick={() => handleGenerateStoicInsight(selectedWeek)}
                  disabled={isGeneratingInsight}
                  style={{ backgroundColor: '#555' }}
                >
                  {isGeneratingInsight ? '✨ Consulting...' : '✨ Seek Stoic Insight'}
                </button>
              )}
              <button className="monospace secondary" onClick={handleCloseModal}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}