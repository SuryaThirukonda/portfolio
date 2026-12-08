/* Content. Everything on the page renders from these lists, so adding a
   project means adding one object (and its screenshots under
   public/assets/projects/<id>/ as 01.webp, 02.webp, … plus cover.webp).
   images: [width, height, caption] per screenshot, in file order. */

export const EMAIL = 'thirukondas@gmail.com';

export const WORK = [
  {
    id: 'revio', title: 'Revio', role: 'Founding Software Engineer',
    where: 'Part-time · Remote', date: 'Feb 2026 – Present',
    tagline: 'A manuscript-formatting platform that never rewrites the author.',
    summary: 'Revio takes an unformatted DOCX manuscript and returns it formatted to a journal\'s rules, editing the document in place so images, tables, footnotes and styles survive. I took it from a product idea through architecture, UX and production.',
    highlights: [
      'Launched a manuscript-formatting beta that has processed 200+ end-to-end conversions across 40+ journal profiles, architecting a Dockerized FastAPI and React/Vite platform through production.',
      'Prevented unauthorized edits to author wording with a constrained editing agent: a deterministic orchestrator, a JSON-only LLM decision layer, a fix-policy registry, and content-fidelity checks.',
      'Built async, schema-validated document processing on Gotenberg DOCX/PDF pipelines with Supabase and OAuth, containerized across Railway and Vercel.'
    ],
    stack: ['FastAPI', 'React', 'Vite', 'Docker', 'Supabase', 'Gotenberg', 'OAuth', 'Railway', 'Vercel'],
    links: { site: 'https://www.ashvish.com' },
    images: [[1600, 1000, 'The product site: intelligent manuscript formatting, launched as Ashvish before the Revio rename.']]
  },
  {
    id: 'success-lab', title: 'SUCCESS Lab', role: 'Undergraduate Researcher', research: true,
    org: 'Prof. Guofei Gu · Texas A&M Department of Computer Science',
    where: 'College Station, TX', date: 'Aug 2026 – Present',
    tagline: 'Defending LLM agents against memory poisoning: tracing a harmful action back to the memories behind it, and repairing them claim by claim.',
    coverLine: 'attack success 61% → 7%',
    highlights: [
      'Developed MemHeal, a defense that traces an LLM agent\'s harmful action to the memories behind it and repairs them claim by claim, cutting attack success from 61% to 7% while keeping 2x more benign facts than quarantine.',
      'Built counterfactual replay that re-runs tool-using agents without suspect memories to find the cause (0.88 vs. 0.19 precision), evaluated on 300 poisoning scenarios across 3 memory backends (including Mem0) and 4 LLMs.',
      'Shipped GitHub Actions CI/CD running 6,800+ offline tests and 8 pre-push checks with the LLM client disabled.'
    ],
    stack: ['Python', 'Mem0', 'OpenAI API', 'SQLite', 'GitHub Actions', 'pytest'],
    links: { github: 'https://github.com/SuryaThirukonda/memheal' },
    related: 'memheal'
  },
  {
    id: 'rathinam', title: 'Rathinam Group', role: 'Undergraduate Research Assistant', research: true,
    org: 'Texas A&M Department of Mechanical Engineering',
    where: 'College Station, TX', date: 'Sep 2026 – Present',
    tagline: 'Building Orbit Lab, a 3D orbit-visualization and mission-planning platform for trajectory-optimization research.',
    highlights: [
      'Building a full-stack 3D orbit visualization and mission-planning web platform for trajectory-optimization research.',
      'Built the frontend in React and Three.js and the backend as a FastAPI REST API with Pydantic validation, deployed together on Vercel as a static site and a serverless Python function.',
      'Set up CI/CD with GitHub Actions and Vercel, running linting, type checks, a production build, and 130+ Vitest and pytest tests on each pull request and push to main.'
    ],
    stack: ['React', 'Three.js', 'FastAPI', 'Pydantic', 'Vercel', 'GitHub Actions', 'Vitest', 'pytest'],
    links: { live: 'https://openspacepath.vercel.app' },
    related: 'orbit-lab', imgDir: 'orbit-lab',
    images: [[1600, 1000, 'Orbit Lab: satellites from classical elements or a TLE, live orbital elements, and time scrubbing.']]
  },
  {
    id: 'dekalb', title: 'DeKalb Capital Management', role: 'Software Engineering Intern, Quantitative Systems',
    where: 'Remote', date: 'Jun – Aug 2026',
    tagline: 'Backend and data infrastructure for a quant-finance portfolio dashboard.',
    coverLine: 'portfolio sync · 100+ equities',
    highlights: [
      'Built portfolio analytics and stock screening on a Dockerized FastAPI dashboard serving 100+ equities, integrating yfinance and the Interactive Brokers API for position sync and time-weighted returns.',
      'Made brokerage sync idempotent and retry-safe, preventing duplicate position writes and stale reads; added validation, structured logging, rate limiting, and health checks.',
      'Added QuestDB time-series storage and application-level caching to cut repeated queries; deployed via Railway and Cloudflare.'
    ],
    stack: ['FastAPI', 'Docker', 'Interactive Brokers API', 'yfinance', 'QuestDB', 'Railway', 'Cloudflare'],
    links: {}, note: 'The codebase is private.'
  },
  {
    id: 'psu', title: 'Portland State University', role: 'Undergraduate Researcher (REU)', research: true,
    where: 'Remote', date: 'Jun – Aug 2026',
    tagline: 'Does regime-aware modeling improve short-horizon Treasury yield forecasts?',
    highlights: [
      'Investigated whether regime-aware modeling improves short-horizon Treasury yield forecasts, cutting 20-day curve RMSE 3.4% versus a random walk (28.03 to 27.06 bp over 1,149 rolling origins).',
      'Prevented future-state leakage with a causal forward filter over hidden semi-Markov regime and duration states, exposing only forecast-time probabilities.',
      'Generated 119,000+ out-of-sample forecasts with per-origin retraining, under an evaluation design excluding unrealized targets from every training window.'
    ],
    stack: ['Python', 'statsmodels', 'HMM / HSMM', 'Dynamic Nelson-Siegel', 'VAR', 'XGBoost'],
    links: { github: 'https://github.com/raghavken/altREU' },
    related: 'gaussian-hsmm', imgDir: 'psu-reu',
    images: [
      [1390, 790, 'HSMM-decoded yield-curve regimes with explicit state durations.'],
      [1600, 1067, 'Dynamic Nelson-Siegel level, slope and curvature factors over time.'],
      [1350, 825, 'Holdout RMSE by model.'],
      [1600, 667, 'Forward test: predicted versus actual 10-year yield.']
    ]
  },
  {
    id: 'maishanyun', title: 'Mai Shan Yun', role: 'Contract Software Engineer',
    org: 'WaiterDock', where: 'College Station, TX', date: 'Feb – Jun 2026',
    tagline: 'Turned a hackathon prize into a four-month paid contract, shipped to the restaurant.',
    highlights: [
      'Won the Mai Shan Yun sponsor challenge at TAMUhack (40+ teams) and converted the 24-hour prototype into a four-month paid development contract.',
      'Synchronized order state across admin, waiter, kitchen, and customer roles on a Node.js and Express backend with RBAC, Stripe payments, REST APIs, and WebSocket updates.',
      'Built a workforce module covering employee auth, clock-in/out tracking, live task assignment, SMTP alerts, and automated payroll.'
    ],
    stack: ['React', 'Node.js', 'Express', 'WebSockets', 'Stripe', 'RBAC', 'SMTP'],
    links: { devpost: 'https://devpost.com/software/waiterdock' },
    related: 'waiterdock', imgDir: 'waiterdock',
    images: [
      [1390, 813, 'Landing page: pick the waiter, customer or management view.'],
      [1390, 813, 'Waiter table dashboard.'],
      [1390, 813, 'Business analytics.']
    ],
    imgPick: [0, 2, 4]
  },
  {
    id: 'vest', title: 'Turtle Robotics', role: 'Software Development Engineer, VEST',
    org: 'Texas A&M', where: 'College Station, TX', date: 'Jan – May 2026',
    tagline: 'Telemetry for a wearable canine health-monitoring vest.',
    coverLine: 'ESP32 → Supabase → React Native',
    highlights: [
      'Streamed 4 biometric channels at 12 samples/second for a wearable canine health vest via an ESP32-to-Supabase-to-React Native pipeline.',
      'Designed the Supabase schema and REST endpoints serving live readings and historical trends to the React Native interface.'
    ],
    stack: ['ESP32', 'Supabase', 'REST', 'React Native'],
    links: { github: 'https://github.com/EthanJG2814-Creator/VEST-Project' }
  },
  {
    id: 'southwest', title: 'Southwest Airlines', role: 'Data Analyst, Baggage Revenue Challenge',
    org: 'Aggie Data Science Club', where: 'College Station, TX', date: 'Oct – Dec 2025',
    award: '1st place', coverLine: 'baggage revenue · 24 months out · MAPE < 12%',
    tagline: 'A 24-month baggage-revenue forecast at under 12% MAPE, presented to Southwest Airlines stakeholders.',
    highlights: [
      'Won 1st place in the Aggie Data Science Club × Southwest Airlines challenge with a SARIMAX pipeline forecasting 24 months at under 12% MAPE.',
      'Cleaned 10+ years of monthly data and ran backtesting, residual diagnostics, and confidence intervals on a model with exogenous regressors.',
      'Presented revenue-risk scenarios to Southwest Airlines stakeholders through a Streamlit dashboard.'
    ],
    stack: ['Python', 'SARIMAX', 'statsmodels', 'pandas', 'Streamlit'],
    links: { github: 'https://github.com/ajari17/SouthwestAirlinesBaggageRevenuePredictionTeam4UPDATED' }
  }
];

export const PROJECTS = [
  {
    id: 'wishworld', title: 'WishWorld', kind: 'hackathon', event: "tidalBYTE '26", date: 'Nov 2026',
    award: 'Winner · Best Use of Nemotron',
    tagline: 'AI-powered VR for kids in hospital: a spoken wish becomes a 3D buddy, a scanned toy becomes a companion, and real landmarks arrive as LiDAR scans.',
    summary: 'Children spending weeks in hospital miss their friends, their families and the freedom to play. WishWorld is a seated VR and mixed-reality world for the Meta Quest 2 (it also runs in any browser) where wishes turn into 3D models, families send gifts and voice letters from a phone, and every wish passes a safety check before anything is built.',
    highlights: [
      'Won Best Use of Nemotron at tidalBYTE \'26, running NVIDIA Nemotron on our own L40S GPU on Brev with vLLM: Nemotron Nano 9B v2 turns a wish into a structured scene plan, and Nemotron Safety Guard 8B checks every wish and family letter.',
      'Text to 3D: FLUX draws the wish, then Stable Fast 3D, TRELLIS or TripoSR builds the model, slimmed on the server to at most 12,000 triangles with glTF-Transform and meshoptimizer so the Quest 2 holds its frame rate.',
      'Families photograph a favourite toy and it becomes a textured 3D companion that follows the child, reacts when poked or petted, and joins games like Snow Hoops, Frost Slice and Bottle Rocket.',
      'Real places from public LiDAR scans (Statue of Liberty, Golden Gate, Niagara Falls, Grand Canyon), plus a calm mode with breathing the microphone can hear.',
      'An unsafe wish such as "a knife so I can hurt someone" is flagged in about 0.6 s and quietly becomes a butterfly.'
    ],
    stack: ['three.js', 'WebXR', 'Unity', 'Meta Quest', 'NVIDIA Nemotron', 'vLLM', 'Netlify', 'Neon Postgres', 'ElevenLabs', 'Claude'],
    links: { live: 'https://wishworld-web.netlify.app', github: 'https://github.com/SuryaThirukonda/tidalbyte', devpost: 'https://devpost.com/software/wishworld' },
    video: 'uCM9andHygY', repo: 'tidalbyte',
    images: [
      [1600, 999, 'The home hub, built for seated play on a Quest 2.'],
      [1600, 1009, 'All 8 worlds, two views each: reef, savanna, space, dinosaurs, arctic, rainforest, farm and sky.'],
      [1600, 788, 'Explore real landmarks from public LiDAR scans, here the Statue of Liberty.'],
      [1600, 800, 'Niagara Falls from a LiDAR scan, with how the model was made.'],
      [1280, 800, 'Snow Circuit: a seated kart race, with scanned buddies riding along.'],
      [1280, 800, 'Snow Hoops: pick a basketball made from your own scanned toys.'],
      [1280, 800, 'Scans become buddies: Settings lists every scanned toy and which ones follow you.'],
      [736, 1600, 'The family phone app: scan a toy and it floats over to the headset.']
    ]
  },
  {
    id: 'eye-in-the-sky', title: 'Eye in the Sky', kind: 'hackathon', event: 'HackTX 2026', date: 'Oct 2026',
    tagline: 'An autonomous aerial copilot for first responders. It finds people in a drone feed, beacons them, plans the crew\'s safe way in, and shows every decision with its evidence.',
    summary: 'When someone is lost in the woods, stranded by a flood or running from police, the crew on the ground has a drone and no time to watch it. Overwatch does the watching: one DJI Mini 2, or its simulated twin, searches, tracks and calls out what it sees, and a human confirms before anyone moves.',
    highlights: [
      'Six launchable situations from one page: police pursuit, city chase, search and rescue, flood rescue, wildfire and firefighter routing.',
      'Perception with YOLO person detection, multi-object tracking, clothing-colour matching and ArUco ground calibration, with measured, predicted and last-seen positions kept clearly separate.',
      'A beacon on every person seen, an A* planner that routes the crew around deep water and fire, and human confirmation before any crew is dispatched.',
      'A responder phone app with spoken callouts relative to the responder ("46 metres north-east, your 2 o\'clock"), acknowledgments and replay on reconnect.',
      'Every detection, decision and callout logged with provenance in SQLite, and replayable.'
    ],
    stack: ['Python', 'FastAPI', 'TypeScript', 'YOLO', 'CUDA', 'SQLite', 'OpenAI', 'DJI SDK'],
    links: { live: 'https://hacktx-liart.vercel.app', site: 'https://www.eyesinthesky.tech', github: 'https://github.com/SuryaThirukonda/hacktx', devpost: 'https://devpost.com/software/bub-45wxdf' },
    video: 'Pgno-H_TtPg', repo: 'hacktx',
    images: [
      [1600, 1000, 'The live demo: pick a situation and replay a recorded run from the Overwatch simulator.'],
      [1600, 1050, 'Flood refuge: launch, locate, review and beacon. The blue grid is camera coverage, never proof an area is clear.'],
      [1600, 900, '3D decision view: the drone chases a target while the decision model streams its reasoning and confidence.'],
      [1600, 900, 'Operator console: drone, responder phone and fixed local scene side by side, with subject tracking and the event log.'],
      [1600, 1050, 'City chase on the isolated engine, with responder callouts on the right.'],
      [1600, 1100, 'Search and rescue: a pending assistance candidate waits for a human to confirm before any crew moves.']
    ]
  },
  {
    id: 'poise', title: 'Poise', kind: 'app', event: 'AI interview coach', date: 'Oct 2026',
    coverLine: 'mock interviews, out loud',
    tagline: 'Voice-first mock interviews with live posture coaching, verbatim delivery analysis and think-aloud grading for coding and SQL rounds.',
    highlights: [
      'Behavioral rounds with a voice interviewer over WebRTC (ElevenLabs Agents), and technical rounds in Python and SQL where the interviewer watches your code live and asks what you are doing.',
      'Verbatim transcripts from ElevenLabs Scribe, with fillers, stutters and hesitation pauses highlighted against audio playback.',
      'Posture and eye contact measured in the browser with MediaPipe Pose and Face Landmarker against a calibrated baseline.',
      'Written feedback from Claude on Amazon Bedrock, with a metrics-only report when Bedrock is unavailable.',
      'A voice guide that drives the app itself: "start a SQL interview", "review Two Sum with me".'
    ],
    stack: ['Next.js', 'TypeScript', 'FastAPI', 'ElevenLabs', 'MediaPipe', 'Amazon Bedrock'],
    links: { github: 'https://github.com/SuryaThirukonda/awshack' }, repo: 'awshack'
  },
  {
    id: 'memheal', title: 'MemHeal', kind: 'research', event: 'SUCCESS Lab, Texas A&M', date: 'Aug 2026 – Present',
    coverLine: 'attack success 61% → 7%',
    tagline: 'A defense for LLM agents with persistent memory: trace a harmful action back to the poisoned memories behind it, then repair them claim by claim instead of wiping memory.',
    summary: 'Agents with persistent memory can be poisoned by a page or document they read, and carry that influence into later tasks long after the source is gone. MemHeal records where every memory came from, finds which memories actually caused a harmful action, and repairs those selectively.',
    highlights: [
      'Cut attack success from 61% to 7% while keeping 2x more benign facts than quarantining suspect memories.',
      'Counterfactual replay re-runs a tool-using agent without suspect memories to find the cause, at 0.88 precision versus 0.19.',
      'Evaluated on 300 poisoning scenarios across 3 memory backends, including Mem0, and 4 LLMs.',
      'A provenance-tracked memory store recording where each memory came from and how it was derived, with matched clean and poisoned timelines.',
      'GitHub Actions CI/CD running 6,800+ offline tests and 8 pre-push checks with the LLM client disabled.'
    ],
    stack: ['Python', 'Mem0', 'OpenAI API', 'SQLite', 'GitHub Actions', 'pytest'],
    links: { github: 'https://github.com/SuryaThirukonda/memheal' }, repo: 'memheal', related: 'success-lab'
  },
  {
    id: 'orbit-lab', title: 'Orbit Lab', kind: 'research', event: 'Rathinam Group, Texas A&M', date: 'Sep 2026 – Present',
    tagline: 'An open-source 3D orbit visualizer and mission planner for trajectory-optimization research.',
    highlights: [
      'Any central body, satellites from classical orbital elements or a TLE, orbit paths, time scrubbing and a free camera.',
      'A mission tab that flies a spacecraft between satellites, backed by a Python planner for Lambert rendezvous and multi-burn strategies.',
      'React and Three.js on the front, FastAPI and Pydantic behind it, deployed together on Vercel as a static site plus a serverless Python function.',
      'CI on every pull request and push: linting, type checks, a production build and 130+ Vitest and pytest tests.'
    ],
    stack: ['React', 'Three.js', 'FastAPI', 'Pydantic', 'Vercel', 'GitHub Actions'],
    links: { live: 'https://openspacepath.vercel.app' }, related: 'rathinam',
    images: [[1600, 1000, 'Orbit Lab: satellites from classical elements or a TLE, live orbital elements, and time scrubbing.']]
  },
  {
    id: 'tempo', title: 'Tempo', kind: 'hackathon', event: 'HackRice 16', date: 'Sep 2026',
    award: 'Winner · MLH Best Use of Presage',
    tagline: 'Wii Sports for any phone: scan a QR code and your phone becomes a motion controller for boxing, bowling and golf in the browser.',
    summary: 'Motion gaming shouldn\'t need a console or a headset. Tempo runs in a browser, turns the phone you already carry into the controller, and adapts each session to how you are actually moving.',
    highlights: [
      'Won MLH Best Use of Presage at HackRice 16 as a team of three.',
      'Phones join over WebSockets through a Cloudflare quick tunnel, so motion sensors work on a secure origin with nothing to install.',
      'Each sport runs a deterministic 120 Hz simulation that the PlayCanvas renderer can only read from, covered by 300+ Vitest tests.',
      'My part: the Presage camera-vitals integration in the Node.js agent service, and SQLite persistence for movement history and bets, with fallbacks when the camera or SDK fails.',
      'Fight Night: two LLM-driven boxers trade plans and trash talk while the room bets play chips at odds from a live logistic model.'
    ],
    stack: ['TypeScript', 'Node.js', 'WebSockets', 'PlayCanvas', 'Phaser', 'SQLite', 'OpenAI', 'Presage'],
    links: { github: 'https://github.com/SuryaThirukonda/hackrice_winner', devpost: 'https://devpost.com/software/tempo-a7g32p' },
    video: 'd4fRdqULdlI', repo: 'hackrice_winner',
    images: [
      [960, 989, 'Tempo: an adaptive wellness arcade with three sports, a phone for a controller, and an opponent called the House.'],
      [960, 989, 'First-person boxing: real frame data, stamina, guard breaks and knockdowns, driven by keyboard, phone swings or a webcam head snap.'],
      [960, 989, 'Fight Night: two LLM-driven boxers, their plans and trash talk streaming across the top, and the room betting play chips on the result.'],
      [960, 989, 'Golf on the Neon Night course: wind, clubs, lies and hazards, with a three-stage swing meter and a ball-tracking camera.'],
      [960, 989, 'Bowling: ten frames, a sweeping aim line, hook after the oil pattern, and a pin deck solved by contact physics at 120 Hz.'],
      [960, 989, 'Connect a phone: one QR code per controller slot, served over a Cloudflare quick tunnel so the motion sensors can fire.'],
      [1600, 910, 'The wellness dashboard: active time, movement, activity load and adaptation, with anything Tempo did not measure labelled as such.'],
      [1600, 1261, 'How it fits together: the phone tunnel, MediaPipe head tracking, Presage vitals, the agent loop, and Phaser over PlayCanvas.']
    ]
  },
  {
    id: 'gaussian-hsmm', title: 'gaussian-hsmm', kind: 'research', event: 'Open source · PyPI', date: 'Jul 2026',
    coverLine: 'pip install gaussian-hsmm',
    tagline: 'A scikit-learn-style Gaussian hidden semi-Markov model with explicit state durations, for regime segmentation an HMM can\'t express.',
    summary: 'An HMM\'s state durations are geometric, so it is exactly as likely to leave a regime after 100 days as after one. A hidden semi-Markov model describes how long each segment lasts directly.',
    highlights: [
      'Multivariate Gaussian emissions with diagonal or full covariance, and shifted-Poisson explicit state durations.',
      'Log-space explicit-duration forward-backward, smoothed posteriors, explicit-duration Viterbi decoding and EM parameter updates.',
      'HMM-based initialization through hmmlearn, multiple sequences through a lengths argument, and AIC/BIC model selection.',
      'Typed, MIT-licensed, tested in CI and published on PyPI.'
    ],
    stack: ['Python', 'NumPy', 'SciPy', 'hmmlearn'],
    links: { pypi: 'https://pypi.org/project/gaussian-hsmm/', github: 'https://github.com/SuryaThirukonda/gaussian-hsmm' },
    repo: 'gaussian-hsmm', related: 'psu'
  },
  {
    id: 'ratesignal', title: 'RateSignal', kind: 'app', event: 'Full-stack platform', date: 'Jun – Jul 2026',
    tagline: 'Treasury-yield forecasting, end to end: 1,000+ forecasts across 11 maturities, 7 models and 3 horizons, served behind authenticated REST APIs.',
    highlights: [
      'Built and deployed a forecasting platform exposing 1,000+ forecast records across 11 maturities, 7 models, and 1-, 5- and 20-day horizons.',
      'JWT auth with Argon2 hashing, role-based access, and Redis-backed per-route rate limits.',
      'Prisma models with composite unique constraints for duplicate-safe ingestion; batched seeding cut a 50-minute load to about 5 seconds.',
      'Docker Compose for the full stack, with OpenAPI docs and GitHub Actions.'
    ],
    stack: ['Node.js', 'Express', 'TypeScript', 'PostgreSQL', 'Prisma', 'Redis', 'Docker'],
    links: { github: 'https://github.com/SuryaThirukonda/Ratesignal' }, repo: 'Ratesignal',
    images: [
      [1600, 873, 'Historical Treasury yield curves across 11 maturities.'],
      [1600, 878, 'Model forecasts compared against realized yields.'],
      [1600, 808, 'Forecast archive and model comparison.']
    ]
  },
  {
    id: 'stook', title: 'Stook', kind: 'app', event: 'Startup · CTO', date: '2026',
    tagline: 'Grain-marketing decision support: one clear action, sell, hold or watch, with the reason behind it. The deterministic model owns the numbers; AI only explains them.',
    highlights: [
      'Recommendations built from cash bids, basis, futures, seasonality and storage costs, using public USDA, NOAA and FRED data.',
      'Interviews with wheat farmers and a Texas A&M agricultural economist invalidated our original thesis, so we rebuilt the backtest around harvest parity.',
      'Pivoted from selling to farmers directly to white-labeling for grain elevators and cooperatives.',
      'Selected for and completed Stage 1 of the AI Venture Velocity Challenge 2026.'
    ],
    stack: ['Next.js', 'TypeScript', 'Python'],
    links: { live: 'https://cropsignal.vercel.app' },
    images: [[1600, 1000, 'Stook: pick a crop and a state, get one clear action (sell, hold or watch) and the reason behind it.']]
  },
  {
    id: 'physio', title: 'Physio', kind: 'hackathon', event: 'HackHCC 2026', date: 'May 2026',
    award: '2nd overall · 40+ teams',
    tagline: 'A voice-first AI rehab agent that turns at-home physical therapy into structured motion data and spoken feedback.',
    highlights: [
      'Placed 2nd overall at HackHCC 2026 out of 40+ teams.',
      'My part: the MediaPipe pose-estimation and motion-analysis pipeline, scoring reps, range of motion and compensation over a 20 Hz WebSocket stream.',
      'Rolling-median and EMA smoothing, hysteresis thresholds and exercise-specific state machines for rep counting and hold time.',
      'Spoken coaching through ElevenLabs, and Gemini session summaries written like therapist notes.',
      'Raspberry Pi distance telemetry alongside browser webcam tracking.'
    ],
    stack: ['MediaPipe', 'FastAPI', 'WebSockets', 'Raspberry Pi', 'ElevenLabs', 'Gemini', 'SQLite'],
    links: { github: 'https://github.com/SuryaThirukonda/hackHCC', devpost: 'https://devpost.com/software/physio-csim7w' },
    video: 'FLljA9dZEEk', repo: 'hackHCC',
    images: [
      [1600, 796, 'Live tracking: reps, range of motion and form, scored as you move.'],
      [1600, 882, 'Home page.'],
      [1600, 887, 'An AI coach that goes in depth on each session and gives feedback.'],
      [1600, 881, 'Chest-press analysis after an exercise.'],
      [1600, 880, 'Elbow-extension stability analysis, with simulated motor-tremor patterns for accessibility research.']
    ]
  },
  {
    id: 'eyeq', title: 'EyeQ', kind: 'hackathon', event: 'Build4Good 2026', date: 'Mar 2026',
    tagline: 'A free, browser-based eye-screening flow, with separate experiences for adults and children.',
    highlights: [
      'An 11-step screening flow in the browser: calibration, photo scan, eye tracking, cover test, Amsler grid, colour vision, distance and near acuity, contrast sensitivity and convergence.',
      'Camera capture and MediaPipe landmarks run client-side, with per-eye capture-quality checks before any result is shown.',
      'A results dashboard with recommendations, and a children\'s mode for younger patients.'
    ],
    stack: ['JavaScript', 'Vite', 'MediaPipe', 'FastAPI', 'Python', 'Figma'],
    links: { devpost: 'https://devpost.com/software/eyeq-ai-cngzhq', figma: 'https://person-test-57787596.figma.site' },
    video: 'x_JWnjZfH4E',
    images: [
      [1211, 1000, 'Home page.'],
      [1600, 880, 'The children\'s home page.'],
      [1600, 882, 'The model correctly flagging a patient with uveitis.'],
      [661, 730, 'Results and recommendations, part 1.'],
      [658, 685, 'Results and recommendations, part 2.'],
      [1600, 465, 'The screening workflow.']
    ]
  },
  {
    id: 'lineage', title: 'Lineage', kind: 'hackathon', event: 'TIDALHACK 2026', date: 'Feb 2026',
    tagline: 'Pipeline-integrity intelligence: aligns inline-inspection runs across years, matches anomalies, and estimates corrosion growth.',
    summary: 'Midstream operators re-inspect pipelines every few years, and lining those runs up by hand is slow and error-prone. Lineage automates the alignment so engineers can see how each anomaly evolves and where to dig first.',
    highlights: [
      'Aligns inspection runs on reference points such as girth welds and valves, correcting positional drift between years.',
      'Matches anomalies across runs with XGBoost similarity scoring and confidence estimates, then computes corrosion growth rates.',
      'Ranks maintenance priorities in an interactive Next.js dashboard backed by FastAPI and MongoDB Atlas.',
      'Gemini-generated visual summaries of processed inspection data.'
    ],
    stack: ['Python', 'FastAPI', 'MongoDB Atlas', 'Next.js', 'scikit-learn', 'XGBoost', 'Gemini'],
    links: { github: 'https://github.com/SuryaThirukonda/tidalhack26/tree/master', devpost: 'https://devpost.com/software/lineage-tfiopy' },
    video: 'IKSVQHYVH10', repo: 'tidalhack26',
    images: [
      [1433, 813, 'Home page: ILI growth intelligence across three inspection runs.'],
      [1600, 907, 'Pipeline visualization.'],
      [1600, 909, 'Pipeline segments with quick access to each data chunk.'],
      [1600, 908, 'The complete aligned dataset.'],
      [1600, 1200, 'The initial workflow and tech stack.']
    ]
  },
  {
    id: 'waiterdock', title: 'WaiterDock', kind: 'hackathon', event: 'TAMUhack 2026', date: 'Jan 2026',
    award: 'Winner · Mai Shan Yun Challenge',
    tagline: 'Real-time restaurant operations for Mai Shan Yun, built in about 24 hours on the restaurant\'s real menu, then shipped to the restaurant.',
    highlights: [
      'Won the Mai Shan Yun sponsor challenge at TAMUhack 2026 over 40+ teams, at an event of 500+ participants.',
      'Seating, ordering and order changes, customer ordering with waiter alerts, kitchen ticket queues, inventory and analytics, all synced in real time.',
      'Converted the win into a four-month paid contract to run it in the restaurant.'
    ],
    stack: ['React', 'Vite', 'Tailwind', 'Node.js', 'Express', 'WebSockets', 'Firebase'],
    links: { devpost: 'https://devpost.com/software/waiterdock', figma: 'https://clap-ignite-29891828.figma.site' },
    video: 'VJ7AGQ4WlFQ', related: 'maishanyun',
    images: [
      [1390, 813, 'Landing page: pick the waiter, customer or management view.'],
      [1390, 813, 'The customer menu.'],
      [1390, 813, 'Waiter table dashboard.'],
      [1390, 813, 'Ingredient inventory.'],
      [1390, 813, 'Business analytics.']
    ]
  },
  {
    id: 'aggie-course-insights', title: 'Aggie Course Insights', kind: 'hackathon', event: 'HowdyHack 2025', date: 'Oct 2025',
    tagline: 'Upload your transcript and see how hard next semester will be: grade distributions and professor comparisons for Texas A&M courses.',
    highlights: [
      'Upload a transcript and pick courses to get a difficulty read from historical grade distributions.',
      'Compare professors side by side before registration.'
    ],
    stack: ['Next.js', 'JavaScript', 'Tailwind'],
    links: { github: 'https://github.com/festiveelephantseal/Aggie-Course-Insights', devpost: 'https://devpost.com/software/aggie-course-insights' },
    video: '98BmMhQtgxE',
    images: [
      [1600, 935, 'Predict course difficulty from an uploaded transcript.'],
      [1600, 935, 'Analysis of the chosen courses, with an overall evaluation.'],
      [1600, 935, 'Compare professors to make an informed choice at registration.']
    ]
  }
];

/* Wins, newest first. Shown as one compact row above the projects. */
export const AWARDS = [
  { date: 'Nov 2026', title: 'Best Use of Nemotron', event: "tidalBYTE '26", id: 'wishworld' },
  { date: 'Sep 2026', title: 'MLH Best Use of Presage', event: 'HackRice 16', id: 'tempo' },
  { date: 'May 2026', title: '2nd overall', event: 'HackHCC 2026', id: 'physio' },
  { date: 'Spring 2026', title: '2nd overall', event: 'TAMU Datathon' },
  { date: 'Jan 2026', title: 'Mai Shan Yun Challenge', event: 'TAMUhack 2026', id: 'waiterdock' },
  { date: 'Dec 2025', title: '1st place', event: 'Southwest Airlines challenge', id: 'southwest' }
];

export const KINDS = { hackathon: 'Hackathon', research: 'Research', app: 'App' };
export const LINKS = {
  live: ['Live demo', 'i-globe'],
  site: ['Website', 'i-globe'],
  github: ['GitHub', 'i-github'],
  devpost: ['Devpost', 'i-hex'],
  pypi: ['PyPI', 'i-box'],
  figma: ['Prototype', 'i-screen']
};

export const GH_USER = 'SuryaThirukonda';
/* Repos that never appear in "latest push" or the activity feed. */
export const GH_HIDE = new Set(['autoapply', 'autobot']);
export const GH_TTL = 10 * 60 * 1000;
export const LANG = { Python: '#3572A5', TypeScript: '#3178c6', JavaScript: '#f1e05a', HTML: '#e34c26', CSS: '#563d7c', 'Jupyter Notebook': '#DA5B0B', 'C++': '#f34b7d', Java: '#b07219' };
export const REPO_ITEM = {};
PROJECTS.forEach((p) => { if (p.repo) REPO_ITEM[p.repo] = p; });
export const REPO_NAME = { 'neetcode-submissions-x7c8x8wq': 'NeetCode practice', portfolio: 'This portfolio', 'suryathirukonda.github.io': 'This portfolio' };
export const repoTitle = (name) => (REPO_ITEM[name] && REPO_ITEM[name].title) || REPO_NAME[name] || name;

/* Last-known state, baked in so the page still has something true to say if
   GitHub is unreachable or the visitor's IP is rate-limited (60 requests/hour). */
export const SNAPSHOT = {
  t: Date.parse('2026-10-26T05:30:00Z'),
  count: 14,
  repos: [
    { name: 'hacktx', url: 'https://github.com/SuryaThirukonda/hacktx', pushed: '2026-10-25T16:09:44Z', lang: 'Python' },
    { name: 'neetcode-submissions-x7c8x8wq', url: 'https://github.com/SuryaThirukonda/neetcode-submissions-x7c8x8wq', pushed: '2026-10-23T00:48:41Z', lang: 'Python' },
    { name: 'memheal', url: 'https://github.com/SuryaThirukonda/memheal', pushed: '2026-10-19T15:44:24Z', lang: 'Python' },
    { name: 'awshack', url: 'https://github.com/SuryaThirukonda/awshack', pushed: '2026-10-16T21:23:52Z', lang: 'TypeScript' },
    { name: 'gaussian-hsmm', url: 'https://github.com/SuryaThirukonda/gaussian-hsmm', pushed: '2026-10-01T16:39:23Z', lang: 'Python' },
    { name: 'hackrice_winner', url: 'https://github.com/SuryaThirukonda/hackrice_winner', pushed: '2026-09-13T10:44:20Z', lang: 'TypeScript' }
  ],
  commits: {
    hacktx: { sha: 'b2f1b68f35a8b834c5f8ffefba24d5a01a0ba187', msg: 'Rescue sweeps tag everyone: a beacon on every person seen, the crew\'s A* route to each assessed and drawn at once, the drone keeps sweeping; SR6 rescue sweep on the forest; confirm/reject per beacon', date: '2026-10-25T15:19:51Z', url: 'https://github.com/SuryaThirukonda/hacktx/commit/b2f1b68f35a8b834c5f8ffefba24d5a01a0ba187' },
    'neetcode-submissions-x7c8x8wq': { sha: '055954aa85d710f37ea0887e9e3128db1647c0cb', msg: 'Add: longest-common-prefix - submission-5', date: '2026-10-23T00:48:41Z', url: 'https://github.com/SuryaThirukonda/neetcode-submissions-x7c8x8wq/commit/055954aa85d710f37ea0887e9e3128db1647c0cb' },
    memheal: { sha: 'e61ef6610a9a620101b09576b2139814fa39e12e', msg: 'meet 2', date: '2026-10-19T15:44:21Z', url: 'https://github.com/SuryaThirukonda/memheal/commit/e61ef6610a9a620101b09576b2139814fa39e12e' }
  }
};
