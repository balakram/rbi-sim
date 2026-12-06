# RBI Grade B Practice Simulator — Phase II & Phase III

**Independent RBI Grade B Practice Simulator – Not affiliated with the Reserve Bank of India.**

A computer-based-test style simulator for RBI Grade B (DR) General: Phase II objective and descriptive papers, full-length mocks, and Phase III interview practice. Runs as a static site (GitHub Pages) with Supabase for accounts and data and a server-side Gemini function for AI feedback. See **SETUP.md**.

## What works
- **CBT examination workspace**: blue header with exam, candidate, paper, server-side countdown and Submit; question area with Mark for Review & Next, Clear Response, Save & Next and Previous; question palette with exam status colours (not visited, not answered, answered, marked, answered & marked); instructions screen; confirmation before submission; automatic submission at zero.
- **Objective papers** (ESI, F&M): single-answer, numerical, statement, match-the-following and assertion–reason questions; negative marking; section-wise scoring; time per question; review with explanations after submission.
- **Descriptive answer writing** (ESI, F&M, English essay / precis / comprehension / letters): live word and character count, suggested word limit, autosave to server plus on-device draft recovery, previous/next navigation, "attempt any 4" rules.
  - **Strict mode**: plain-text editor, paste blocked, no hints, answers or AI until submission; tab switches noted.
  - **Learning mode**: formatting toolbar, key-point checklist, model answer, AI evaluation on demand.
- **AI evaluation** (Gemini, server-side): marks estimated against configurable weights (content 25, concepts 20, analysis 15, relevance 15, structure 10, examples 10, language 5), strengths, weaknesses, missing points, conceptual mistakes, irrelevant content, grammar corrections, suggestions, an improved answer and a comparison. Labelled as a practice estimate, never as official marks. Marks are computed by the server from the criterion scores, not taken from the model.
- **Full-length Phase II mock** (5 separately timed parts) and **individual paper mocks**; **sectional** topic-wise tests; admin-defined fixed tests.
- **Phase III interview**: 47-question bank with guidance, mock interviews answered by voice (live transcript where the browser supports it, recording kept on the device) or typing; AI follow-up questions; measured indicators (words per minute, filler words, thinking time); AI feedback on content, clarity, relevance, communication and structure — or self-assessment without AI.
- **Question bank**: filters by phase, paper, topic, type, difficulty, marks, source and year; search; bookmarks; personal notes; custom tests; "attempt my incorrect questions". Verified previous-year questions are labelled separately from practice and AI-generated questions.
- **Dashboard and analytics**: attempts, questions attempted, descriptive answers, average score, accuracy, time per question, descriptive AI average, trends, subject and topic accuracy, weak and strong topics, writing-criteria averages, practice schedule, personalised improvement report after every test.
- **Admin panel**: add / edit / delete questions, bulk CSV/JSON upload, review queue, AI-drafted questions for review, fixed mock tests, editable exam pattern, AI settings.
- **Security**: Supabase Auth, row-level security on every table, answer keys hidden until submission, server-side timing and scoring, AI key only on the server.

## Content
178 questions written for this simulator (85 objective ESI/F&M, 12 English drills, 34 descriptive with model answers and key points, 47 interview). None is presented as a previous-year question. Numerical answers were checked by script.

## Layout
```
index.html, css/app.css            interface
js/app.js                          boot, routing, shell
js/views/                          dashboard, exam workspace, results, practice, interview, bank, history, analytics, settings, admin
js/api/                            local demo backend and Supabase backend (same interface)
js/builder.js, session.js          paper construction and multi-part mocks
js/scoring.js, stats.js            local scoring, coverage check, reports, analytics
supabase/migrations/001_schema.sql tables, row-level security, exam functions
supabase/seed.sql                  question bank
supabase/functions/ai/             Gemini evaluation, interview and question-drafting function (+ tests)
content/                           question sources and build script
```
