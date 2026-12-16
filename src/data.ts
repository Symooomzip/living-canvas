export const email = 'mr.fakir.mohammed@gmail.com'
export const github = 'https://github.com/Symooomzip'
export const linkedin = 'https://linkedin.com/in/mohammed-fakir'
export const categories = ['All', 'AI engineering', 'Data & BI', 'Computer vision', 'Full stack'] as const
export const archive = [
  ['Secure Banking Transaction Monitor', 'Secure-Banking-Transaction-Monitor-SBTM-'],
  ['Heart Disease Prediction', 'heart-disease-prediction'],
  ['React Chatbot', 'react_chatbot'],
  ['MERN Storefront', 'ecommerce-mern-stack'],
  ['Streamlit Chatbot', 'basic-chatbot-for-beginners'],
]
export const projects = [
  {
    title: 'Qalb',
    category: 'AI engineering',
    metric: '500 patient cases',
    intro:
      'Follow a heartbeat from an ECG trace to a beating 3D heart. Practise reading the signal, then challenge the model or a friend.',
    detail:
      'I ported a PyTorch network to JavaScript so the ECG stays in the browser. Across 200 ECGs, the largest score difference between the implementations was 0.004. Qalb is an educational tool.',
    stack: ['PyTorch', 'JavaScript', 'Cloudflare'],
    repo: 'qalb',
    live: 'https://qalb-ecg.vercel.app',
    images: ['/work/hearts.jpg', '/work/training.jpg', '/work/duel.jpg', '/work/live.jpg'],
    captions: [
      'A heartbeat in 3D',
      'Training with annotated answers',
      'Playing against the model',
      'Multiplayer on two phones',
    ],
  },
  {
    title: 'Ask the Warehouse',
    category: 'AI engineering',
    metric: '73 / 80 with retry',
    intro:
      'Ask a sales question in English or French. A small language model writes SQL, then the browser runs it and plots the result.',
    detail:
      'The first LoRA pilot scored 4 out of 80. I trained v3 on 11,832 examples across 1,026 schemas. It scored 71 out of 80 on the bilingual evaluation, or 73 with a schema hint and one retry under lenient scoring. The live model can take around 40 seconds to wake up.',
    stack: ['Qwen', 'LoRA', 'SQLite', 'AWS Lambda'],
    repo: 'ask-the-warehouse',
    live: 'https://symooomzip.github.io/ask-the-warehouse/live.html',
    images: ['/work/demo.gif'],
    captions: ['From a question to a sales chart'],
  },
  {
    title: 'CodeGen OS',
    category: 'AI engineering',
    metric: '0.73% of weights trained',
    intro:
      'Run your own Python prompt on CodeGen-350M and its LoRA adapter. Compare the answers side by side or replay six recorded runs.',
    detail:
      'Our team fine-tuned 0.73% of the weights on a dataset of 16,750 examples. The comparison holds the prompt, settings and seed constant. Live prompts run on AWS and can take a minute after idle.',
    stack: ['Python', 'PyTorch', 'PEFT', 'LoRA', 'AWS Lambda', 'Docker'],
    repo: 'lora-codegen-finetuning',
    live: 'https://symooomzip.github.io/lora-codegen-finetuning/',
    images: ['/work/os.png', '/work/os-xp.png'],
    captions: ['Python comparison and adapter monitor', 'XP desktop theme'],
  },
  {
    title: 'Souk Pulse',
    category: 'Data & BI',
    metric: '18 cities',
    intro:
      'How much more does it cost to make harira today? Explore Moroccan prices since 2017 through a 3D market and the ingredients of familiar dishes.',
    detail:
      'I built a Python pipeline for official HCP price data. Three.js draws the dishes and spices in code. The map uses official indices, while the recipe costs are estimates.',
    stack: ['Three.js', 'Python', 'Vite'],
    repo: 'souk-pulse',
    live: 'https://souk-pulse.vercel.app',
    images: ['/work/journey.jpg', '/work/harira.jpg', '/work/map.jpg', '/work/couscous.jpg'],
    captions: [
      'Prices across Morocco',
      'Inside a bowl of harira',
      'City comparison',
      'Couscous ingredient breakdown',
    ],
  },
  {
    title: 'Fasl',
    category: 'AI engineering',
    metric: '5,000+ articles',
    intro:
      'Ask about Moroccan law in Darija, Arabic, French or English. Open the cited article and check the exact words behind the answer.',
    detail:
      'I built checks for quotes and numbers against ten official laws. The first model configuration quoted the expected article on 30 of 34 answerable questions. The current model order has yet to be evaluated.',
    stack: ['JavaScript', 'Cloudflare Workers', 'Groq'],
    repo: 'fasl',
    live: 'https://fasl-maroc.vercel.app',
    images: ['/work/home.png'],
    captions: ['Question desk and law browser'],
  },
  {
    title: 'Nouba',
    category: 'Full stack',
    metric: '4 languages',
    intro:
      'Scan a QR code, take a number and follow your place in line without giving the shop your name or phone number.',
    detail:
      'Each staff action has a unique ID. A SQLite transaction checks the current ticket before it advances the queue. WebSockets keep the desk, waiting room and customer screens in sync.',
    stack: ['Cloudflare Workers', 'SQLite', 'WebSockets'],
    repo: 'nouba',
    live: 'https://nouba.m-fakir.workers.dev',
    images: ['/work/home-en.png', '/work/desk-en-desktop.png', '/work/room-fr-desktop.png'],
    captions: ['Start a queue', 'Staff desk', 'Waiting room in French'],
  },
  {
    title: 'MécaTrack',
    category: 'Full stack',
    metric: '3 staff roles',
    intro: 'Follow one repair ticket from the workshop to the front desk and see what the garage owner sees.',
    detail:
      'In the French demo, open ticket 48 as the mechanic, then switch to the owner view to find its photos. The public repository documents the app with screenshots.',
    stack: ['Next.js', 'TypeScript', 'Supabase', 'Cloudflare R2'],
    repo: 'mecatrack-captures',
    live: 'https://mecatrack-demo.vercel.app/demo',
    images: ['/work/garage.png'],
    captions: ['Garage management overview'],
  },
  {
    title: 'Oil Spill Detection',
    category: 'Computer vision',
    metric: '0.88 validation IoU',
    intro:
      'Where does an oil spill end and open water begin? This tool traces spill boundaries in satellite and aerial images.',
    detail:
      'I compared five segmentation architectures. VMUNet led with 0.8769 validation IoU. The Gradio interface shows the predicted mask alongside the original image.',
    stack: ['Python', 'PyTorch', 'VMUNet', 'Gradio'],
    repo: 'oil-spill-detection-ml',
    images: ['/oilspill/02-segmentation.webp', '/oilspill/01-classification.webp'],
    captions: ['Segmentation mask and overlay', 'Image classification'],
  },
  {
    title: 'Classroom Vision',
    category: 'Computer vision',
    metric: '0.812 test mAP50',
    intro:
      'A team project that detects five visible classroom behaviors in photos, videos and a webcam feed.',
    detail:
      'We recorded and annotated 430 photos with 4,271 boxes. Our original YOLOv8m run scored 0.81 mAP50 on the test set. I later rebuilt the pipeline with separate splits to avoid data leakage. Faces in these examples are blurred.',
    stack: ['YOLOv8', 'Python', 'FastAPI', 'React'],
    repo: 'student-behavior-detection-yolov8',
    images: ['/yolo/01-detection.webp', '/yolo/02-video.webp'],
    captions: ['Image detection · faces blurred', 'Video analysis · faces blurred'],
  },
  {
    title: 'Customer Lifetime Value',
    category: 'Data & BI',
    metric: '0.81 churn ROC-AUC',
    intro:
      'Which customers are likely to leave? At Dislog Group I connected a sales warehouse to churn, segmentation and lifetime value models.',
    detail:
      'I built the Python ETL pipeline for over 9 million sales records and roughly 105,000 customers. RFM features and K-Means identified segments. Power BI brought the results together. These screens show anonymized demo data. The client repository is private.',
    stack: ['Python', 'SQL Server', 'XGBoost', 'K-Means', 'Power BI'],
    images: [
      '/clv/01-clv-overview.webp',
      '/clv/02-segments.webp',
      '/clv/03-churn.webp',
      '/clv/04-executive.webp',
    ],
    captions: [
      'Lifetime value · demo data',
      'Customer segments · demo data',
      'Churn · demo data',
      'Executive view · demo data',
    ],
  },
  {
    title: 'Market Sentiment',
    category: 'Data & BI',
    metric: '4 dashboard views',
    intro: 'Explore how news and social sentiment move alongside market volatility.',
    detail:
      'I combined news, Reddit and Twitter data with economic indicators in MongoDB. VADER and TextBlob scored the text. Four Power BI views let readers compare sources and time periods. The analysis measures correlations.',
    stack: ['Python', 'MongoDB', 'VADER', 'TextBlob', 'Power BI'],
    repo: 'big-data-bi-project',
    images: [
      '/Sentiement/page1.png',
      '/Sentiement/page 2.png',
      '/Sentiement/page3.png',
      '/Sentiement/page4.png',
    ],
    captions: ['Market overview', 'Sentiment distribution', 'News and indicators', 'Financial analysis'],
  },
]
export const roles = [
  {
    date: 'Feb – Jul 2026',
    role: 'Data Scientist',
    company: 'Dislog Group',
    where: 'Internship · Bouskoura, Morocco',
    text: 'I built a SQL Server warehouse and a Python pipeline for more than 9 million sales records. I used that data to segment customers, estimate lifetime value and train a churn model that reached 0.81 ROC-AUC.',
    stack: ['Python', 'SQL Server', 'XGBoost', 'Power BI'],
  },
  {
    date: 'Aug 2024 – Jun 2025',
    role: 'Full Stack Developer',
    company: 'Freelance',
    where: 'Self-employed · Remote',
    text: 'Between my two internships at Dislog, I worked remotely on a football jersey store. I built the online storefront in Next.js and the services behind it in NestJS.',
    stack: ['Next.js', 'NestJS', 'TypeScript'],
  },
  {
    date: 'Apr – Jul 2024',
    role: 'Full Stack Developer',
    company: 'Dislog Group',
    where: 'Internship · Bouskoura, Morocco',
    text: 'I built a web app for debt collection and a desktop tool that caught inconsistent driver route assignments. The second tool connected directly to SQL Server and automated corrections.',
    stack: ['MongoDB', 'Express', 'React', 'Node.js', '.NET'],
  },
]
export const desk = [
  {
    title: 'Languages',
    x: 24,
    y: 53,
    text: 'I speak Arabic, Moroccan Darija, French and English. I’m based in Casablanca and open to working with teams around the world.',
    note: 'Arabic · Darija · French · English',
  },
  {
    title: 'About me',
    x: 51,
    y: 49,
    text: 'I’m Mohammed, a data scientist and AI engineer in Casablanca. I started in full-stack development. Today I build the data pipelines, models and interfaces behind tools people can use.',
    note: 'Open to remote and international roles',
  },
  {
    title: 'Education',
    x: 79,
    y: 50,
    text: 'I earned my master’s in Data Science & Artificial Intelligence in 2026 and my bachelor’s in Applied Computer Science in 2024, both at Mundiapolis University in Casablanca.',
    note: 'Mundiapolis University · 2021–2026',
  },
]
export const skills = [
  {
    title: 'Machine learning',
    tools: ['Python', 'PyTorch', 'scikit-learn', 'XGBoost', 'pandas', 'NumPy', 'Jupyter'],
    example: 1,
  },
  {
    title: 'AI engineering',
    tools: ['Hugging Face', 'PEFT', 'FastAPI', 'ChromaDB', 'Docker', 'AWS Lambda'],
    example: 0,
  },
  {
    title: 'Data & BI',
    tools: ['SQL Server', 'Power BI', 'MongoDB', 'MySQL', 'PostgreSQL', 'Excel'],
    example: 2,
  },
  {
    title: 'Full stack',
    tools: ['React', 'TypeScript', 'Node.js', 'NestJS', '.NET', 'Git', 'Java', 'Flutter'],
    example: 5,
  },
]
