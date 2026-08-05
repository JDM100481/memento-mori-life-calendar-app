# Memento Mori Life Calendar

A minimalist React life-calendar experience inspired by the "memento mori" concept. This app visualizes an 80-year life in weeks, letting users journal weekly notes, lock meaningful moments, and generate reflective insights using Gemini AI.

## Features

- Life calendar grid: 80 years × 52 weeks
- Birthdate-based age and week calculations
- Weekly notes with lock/save support
- Stoic insight generation per week via Gemini API
- Legacy reflection synthesis from locked diary entries
- Persistent local storage for user data, reflections, and week notes
- Responsive styling with a calming, minimalist theme

## How it works

1. Enter your name and birth date.
2. The app calculates years lived, weeks lived, weeks remaining, and percentage elapsed.
3. Click any week cell to add journal entries for that week.
4. Lock meaningful notes to preserve them.
5. Use the "Seek Stoic Insight" button to generate a reflection for a week.
6. Use the "Distill from Diary" button to synthesize a short legacy statement from locked entries.

## Setup

This project is a single React component file: `memento_mori_life_calendar.tsx`.

### Requirements

- React/TypeScript environment
- Browser local storage support
- Gemini API key for AI generation

### Gemini API

The app includes a Gemini content helper that calls the Google Generative Language API. Configure your environment to populate the `apiKey` value at runtime.

In `memento_mori_life_calendar.tsx`:

```js
const apiKey = ""; // API key is populated at runtime by the environment
```

You should inject the API key securely at runtime instead of hard-coding it.

### Development

Use your existing React build system to compile and run the app. If this file is added to a React application, ensure it is imported and rendered as the main component.

Example:

```tsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './memento_mori_life_calendar';

ReactDOM.createRoot(document.getElementById('root')!).render(<App />);
```

## Notes

- All user state is stored in browser `localStorage` under keys:
  - `mementoMoriUserData`
  - `mementoMoriReflections`
  - `mementoMoriWeekNotes`
- Resetting clears all stored data and restarts onboarding.
- The calendar is fixed to 80 years and 52 weeks per year.
- Week notes can be locked to preserve them and exclude them from editing.

## Customization

- Change `LIFESPAN_YEARS` or `WEEKS_PER_YEAR` to alter the calendar span.
- Adjust styling inside the internal `<style>` block for a different look.
- Replace the Gemini helper with another AI provider or local prompt service if needed.

## License

This repository contains a single UI component and is free to adapt for personal or creative use.