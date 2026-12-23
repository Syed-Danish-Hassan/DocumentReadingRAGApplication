export interface GuideStep {
  id: string;
  title: string;
  description: string;
  command?: string;
}

export interface DeploymentGuide {
  id: 'colab' | 'kaggle' | 'local' | 'migrate';
  label: string;
  subtitle: string;
  hardwareNote: string;
  steps: GuideStep[];
}

export const DEPLOYMENT_GUIDES: DeploymentGuide[] = [
  {
    id: 'colab',
    label: 'Google Colab (T4)',
    subtitle: 'Immediate free cloud GPU testing with Streamlit exposed over Cloudflare Tunnel.',
    hardwareNote: 'Runtime -> Change runtime type -> T4 GPU (15.8 GB VRAM).',
    steps: [
      {
        id: 'colab-1',
        title: 'Verify GPU allocation',
        description: 'Confirm the Tesla T4 is visible before installing Ollama.',
        command: '!nvidia-smi --query-gpu=name,memory.total --format=csv,noheader',
      },
      {
        id: 'colab-2',
        title: 'Install Ollama and start the daemon',
        description: 'Runs Ollama locally inside the Colab container and waits for port 11434.',
        command: `!curl -fsSL https://ollama.com/install.sh | sh
import subprocess, time, httpx
subprocess.Popen(["ollama", "serve"], stdout=open("/tmp/ollama.log", "w"), stderr=subprocess.STDOUT)
for _ in range(30):
    try:
        if httpx.get("http://127.0.0.1:11434/api/tags", timeout=2).status_code == 200:
            print("Ollama ready"); break
    except Exception:
        time.sleep(1)`,
      },
      {
        id: 'colab-3',
        title: 'Pull quantized T4-friendly models',
        description: 'All four roles fit sequentially inside 16 GB VRAM with room for 8K context.',
        command: `!ollama pull qwen2.5vl:3b
!ollama pull qwen2.5:3b
!ollama pull llama3.2:3b
!ollama pull qwen2.5:7b`,
      },
      {
        id: 'colab-4',
        title: 'Install Python dependencies & place .env',
        description: 'Unzip the downloaded project archive into /content/hybrid-rag and install packages.',
        command: `%cd /content/hybrid-rag
!pip install -q -r requirements.txt
!cp .env.example .env`,
      },
      {
        id: 'colab-5',
        title: 'Optional: persist vectors to Google Drive',
        description: 'Mount Drive so indexed books survive Colab session timeouts.',
        command: `from google.colab import drive
drive.mount("/content/drive")
# Then update .env:
# CHROMA_PERSIST_DIR=/content/drive/MyDrive/hybrid_rag/chroma_db
# UPLOAD_DIR=/content/drive/MyDrive/hybrid_rag/uploads`,
      },
      {
        id: 'colab-6',
        title: 'Launch Streamlit web UI in background',
        description: 'Starts the Streamlit server cleanly on port 8501 inside Colab.',
        command: `import subprocess, time
subprocess.Popen(
    ["streamlit", "run", "app.py", "--server.address=0.0.0.0", "--server.port=8501", "--server.headless=true"],
    stdout=open("/tmp/streamlit.log", "w"),
    stderr=subprocess.STDOUT,
)
time.sleep(3)
print("Streamlit listening on http://127.0.0.1:8501")`,
      },
      {
        id: 'colab-7',
        title: 'Expose public HTTPS URL via Cloudflare Tunnel',
        description: 'Prints a public *.trycloudflare.com link pointing at Streamlit port 8501 (no account needed).',
        command: `!wget -q https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64 -O /usr/local/bin/cloudflared
!chmod +x /usr/local/bin/cloudflared
!cloudflared tunnel --url http://127.0.0.1:8501`,
      },
    ],
  },
  {
    id: 'kaggle',
    label: 'Kaggle Notebook (2x T4)',
    subtitle: '30 GB combined VRAM lets you run 7B vision and 14B synthesis comfortably.',
    hardwareNote: 'Notebook Settings -> Accelerator: GPU T4 x2 · Enable Internet access.',
    steps: [
      {
        id: 'kaggle-1',
        title: 'Confirm dual T4 GPUs',
        description: 'Verify both devices appear under CUDA.',
        command: '!nvidia-smi --query-gpu=index,name,memory.total --format=csv,noheader',
      },
      {
        id: 'kaggle-2',
        title: 'Install Ollama with zstd prerequisite',
        description: 'Minimal Debian images on Kaggle occasionally need zstd before running the Ollama installer.',
        command: `!apt-get update -qq && apt-get install -y -qq zstd
!curl -fsSL https://ollama.com/install.sh | sh
import subprocess, os
os.environ["OLLAMA_NUM_PARALLEL"] = "2"
subprocess.Popen(["ollama", "serve"], stdout=open("/tmp/ollama.log", "w"), stderr=subprocess.STDOUT)`,
      },
      {
        id: 'kaggle-3',
        title: 'Pull upgraded Kaggle Dual-T4 models',
        description: 'Uses the extra VRAM for stronger chart extraction and table reasoning.',
        command: `!ollama pull qwen2.5vl:7b
!ollama pull qwen2.5:7b
!ollama pull llama3.2:3b
!ollama pull qwen2.5:14b`,
      },
      {
        id: 'kaggle-4',
        title: 'Configure persistent working directory',
        description: 'Store ChromaDB/FAISS inside /kaggle/working so outputs can be saved as a Dataset version.',
        command: `!pip install -q -r requirements.txt
# Use the Environment Configurator -> Kaggle Dual T4 preset,
# download .env, and upload it into /kaggle/working/hybrid-rag/.env`,
      },
      {
        id: 'kaggle-5',
        title: 'Launch Streamlit & open public tunnel',
        description: 'Run Streamlit on port 8501 and expose it via cloudflared (or localtunnel) to upload multiple PDFs.',
        command: `import subprocess, time
subprocess.Popen(["streamlit", "run", "app.py", "--server.address=0.0.0.0", "--server.port=8501", "--server.headless=true"])
time.sleep(3)
!wget -q https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64 -O /usr/local/bin/cloudflared
!chmod +x /usr/local/bin/cloudflared
!cloudflared tunnel --url http://127.0.0.1:8501`,
      },
    ],
  },
  {
    id: 'local',
    label: 'Local Server',
    subtitle: 'Private LAN deployment using Ollama or OpenAI-compatible vLLM with Docker Compose.',
    hardwareNote: 'Requires NVIDIA Container Toolkit (for GPU passthrough) or native Ollama installation.',
    steps: [
      {
        id: 'local-1',
        title: 'Option A: Native Python + Ollama',
        description: 'Fastest setup on workstations, Linux servers, or Apple Silicon.',
        command: `python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Edit .env: set APP_ENV=local_server and STREAMLIT_ENABLE_TUNNEL=false
streamlit run app.py`,
      },
      {
        id: 'local-2',
        title: 'Option B: Docker Compose (Ollama + App)',
        description: 'Isolates runtime dependencies and mounts ./storage persistently.',
        command: `cp .env.example .env
docker compose up --build -d
# Pull models into the Ollama container
docker exec -it hybrid-rag-ollama ollama pull qwen2.5vl:7b
docker exec -it hybrid-rag-ollama ollama pull qwen2.5:14b
docker exec -it hybrid-rag-ollama ollama pull llama3.1:8b
docker exec -it hybrid-rag-ollama ollama pull nomic-embed-text`,
      },
      {
        id: 'local-3',
        title: 'Option C: Point at an OpenAI-compatible vLLM server',
        description: 'No code edits required—switch LLM_BACKEND=openai in .env.',
        command: `vllm serve Qwen/Qwen2.5-14B-Instruct-AWQ --port 8000 --max-model-len 16384
# In .env:
# LLM_BACKEND=openai
# OPENAI_BASE_URL=http://127.0.0.1:8000/v1
# ORCHESTRATOR_MODEL=Qwen/Qwen2.5-14B-Instruct-AWQ`,
      },
    ],
  },
  {
    id: 'migrate',
    label: 'Cloud-to-Local Migration',
    subtitle: 'Checklist to move indexed PDFs and code from Colab/Kaggle to your own hardware cleanly.',
    hardwareNote: 'Zero Python file changes are required—only .env and the ./storage folder move.',
    steps: [
      {
        id: 'mig-1',
        title: 'Archive the persistent storage folder on Colab/Kaggle',
        description: 'Captures uploaded PDFs, ChromaDB or FAISS indices, and indexed_manifest.json.',
        command: 'tar -czf hybrid_rag_storage.tar.gz storage/',
      },
      {
        id: 'mig-2',
        title: 'Download and extract on the local server',
        description: 'Extract directly into the project root beside app.py and docker-compose.yml.',
        command: 'tar -xzf hybrid_rag_storage.tar.gz -C /path/to/hybrid-rag/',
      },
      {
        id: 'mig-3',
        title: 'Keep embedding model identical (or re-index)',
        description: 'Changing EMBEDDING_MODEL dimensions requires resetting the index and re-ingesting PDFs; LLM model swaps do NOT require re-indexing.',
      },
      {
        id: 'mig-4',
        title: 'Disable public tunneling & upgrade LLM tags',
        description: 'Set APP_ENV=local_server, STREAMLIT_ENABLE_TUNNEL=false, and update VISION_MODEL, TABLE_MODEL, TEXT_MODEL, and ORCHESTRATOR_MODEL in .env.',
      },
      {
        id: 'mig-5',
        title: 'Verify existing citations immediately',
        description: 'Launch streamlit run app.py (or docker compose up -d), open Ask Documents, and confirm previously indexed PDFs appear in the sidebar.',
      },
    ],
  },
];
