# DocLens

**Ask a question about your files, then check the passage behind the answer.** DocLens is a retrieval-augmented generation (RAG) app for PDF, DOCX and TXT documents. Compare semantic search with keyword search, or use Groq or local Ollama to turn the retrieved passages into an answer with numbered citations.

[**Live demo**](https://doclens-pv19.cheerfulrobin32.chatgpt.site) · [Public app source](hosted/) · [Local setup](#quick-start) · [Try the demo](#try-the-demo) · [How it works](#how-it-works) · [API](#api) · [Tests](#tests) · [Troubleshooting](#troubleshooting)

## Try it on your phone or laptop

Open [DocLens](https://doclens-pv19.cheerfulrobin32.chatgpt.site), tap **Try a sample document** and send the prefilled question. Tap **[1]** to read the evidence. No installation or account is needed.

| Version | Retrieval | Answers | Best for |
| --- | --- | --- | --- |
| [Public web app](hosted/) | Browser-based keyword search or MiniLM | Groq or search only | Trying DocLens from a modern mobile or desktop browser |
| [Python application](app.py) | FastAPI, FAISS, MiniLM or TF-IDF | Local Ollama, Groq or search only | Running locally and comparing retrieval techniques |

The public app starts with **Groq** enabled. The question and up to four excerpts go to Groq and may include the full text of a short document. Select **Settings → Search only** before handling private files. Shared limits apply to AI requests. See the [web hosting guide](hosted/README.md) for architecture, privacy and deployment details.

The following example and setup instructions cover the Python application.

## A question in different words

> **Which device senses a motorcycle leaning?**

The [sample design notes](sample.txt) describe a two-wheeler safety prototype. They use the phrase **vehicle tilt**. Here is what the two search methods returned for the same question with generation disabled.

| Search method | Observed result |
| --- | --- |
| TF-IDF keyword search | No matching passages |
| MiniLM + FAISS semantic search | `sample.txt`, passage 1, cosine similarity **0.424** |

**Retrieved excerpt**

> The MPU-6050 sensor measures acceleration and angular velocity. The prototype uses these readings to estimate vehicle tilt.

This example shows why wording matters. The score measures similarity for one query and passage. It says nothing about overall accuracy or whether a generated answer is correct.

## Quick start

Use **Python 3.11 or 3.12**, **Node.js 22.12+** with npm, and Git. Vite builds the React frontend. FastAPI serves both the built app and the API on one local port. Search and local Ollama require no API key. [Groq](#generate-with-groq) is optional.

```sh
git clone https://github.com/PrajwalPV19/DocLens.git
cd DocLens
```

If you downloaded a ZIP, extract it and open a terminal in the folder containing `app.py` instead.

### Build the interface

From the repository root, run these commands once after cloning and again when the frontend dependencies or source change.

```sh
npm --prefix frontend ci
npm --prefix frontend run build
```

Start the backend using the instructions for your operating system below.

### Windows PowerShell

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install torch --index-url https://download.pytorch.org/whl/cpu
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe app.py
```

For Python 3.11, use `py -3.11` in the first command.

### macOS and Linux

```sh
python3 -m venv .venv
source .venv/bin/activate
if [ "$(uname -s)" = "Linux" ]; then
  python -m pip install torch --index-url https://download.pytorch.org/whl/cpu
fi
python -m pip install -r requirements.txt
python app.py
```

Open [DocLens](http://127.0.0.1:8000) in your browser. Press **Ctrl+C** in the terminal to stop the server.

### Optional Docker setup for the Python app

From the repository root:

```sh
docker build -t doclens .
docker run --rm -p 127.0.0.1:8000:8000 doclens
```

For Groq, add `--env-file .env` before the image name after configuring the key below. A hosted Python service can supply `PORT` and `GROQ_API_KEY` at runtime. Keep this container private or behind authenticated access and rate limits. The public demo uses the separate [hosted app](hosted/), which has built-in generation limits.

### Frontend development

For live updates, keep FastAPI running on port 8000 and run `npm --prefix frontend run dev` from the project root in a second terminal. Open the URL printed by Vite. The [Vite proxy](frontend/vite.config.js) forwards `/sample`, `/config` and `/ask` to FastAPI. The built interface at port 8000 changes only after a new build.

## Try the demo

1. Choose **Try a sample document** and keep **Semantic** selected. The browser starts in **Search only** mode on each page load.
2. Press **Enter** or click the up arrow. The first semantic search downloads [all-MiniLM-L6-v2](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2). Find the sensor measurements in the expanded passage under **Sources**.
3. Change the question to *Which device senses a motorcycle leaning?* Run it once with **Semantic** and once with **Keyword**. Open **History** to compare the saved results.
4. Click **New question** to remove the sample, then drag documents onto the page or select **Attach files**. For PDFs, the evidence includes the page number. DOCX and TXT results use passage numbers.

### Generate with Groq

1. Create a private key in [Groq Console](https://console.groq.com/keys). Revoke any key previously shared in chat or committed to source control.
2. Copy [`.env.example`](.env.example) to `.env` **next to `app.py`**. In PowerShell, run `Copy-Item .env.example .env` once if you do not already have a file. Open `.env` in your editor and set `GROQ_API_KEY`. Leave `GROQ_MODEL=openai/gpt-oss-20b` or choose another [supported chat model](https://console.groq.com/docs/models).
3. Restart FastAPI and refresh DocLens. Open **Settings → Answer mode → Groq · Cloud**. Close settings and select **Try a sample document**. Submit the question, look for **Generated answer · Groq** and expand citation `[1]`.
4. Switch back to **Search only** or **Ollama · Local** before asking questions about documents you want to keep local.

**Data flow.** Groq mode sends the current question and up to four retrieved passages to Groq. For a short document that may include all its text. FastAPI sends no file metadata or previous questions to Groq. The browser gets a configuration flag from `GET /config`. The API key stays on the backend.

**Hosting.** Use your host’s private backend environment variables for the key. Keep it out of `frontend/`, any `VITE_*` variable, Git and Docker images. The current server is intended for personal use. Before exposing it publicly, add authentication, request limits and user isolation to control access to your Groq quota and uploaded documents.

### Generate an answer locally

Install [Ollama](https://ollama.com/download), start it and run this command in a second terminal.

```sh
ollama pull qwen2.5:3b
```

Select **Settings → Answer mode → Ollama · Local** and try the original sample question, *What does the MPU-6050 sensor measure?* Look for a **Generated answer** that cites `[1]`. Click the citation to expand its source and check both measurements.

If the selected provider is unavailable or the answer has missing or out-of-range citation numbers, DocLens displays the retrieved passages with a status message. Citation checks verify the reference numbers. You still need to check whether the passages support each claim.

## How it works

```mermaid
flowchart TD
    D["PDF, DOCX or TXT"] --> P["Extract text and split into passages"]
    P --> S["MiniLM embeddings and FAISS"]
    P --> K["TF-IDF vectors"]
    Q["Question"] --> S
    Q --> K
    S --> R["Up to four passages from the selected method"]
    K --> R
    R --> E["Evidence with source locations"]
    R --> L["Optional generation with Groq or Ollama"]
    L --> C["Check citation numbers"]
    C --> A["Cited answer or search status"]
```

| Stage | Implementation | Design choice |
| --- | --- | --- |
| Interface | [React and Vite](frontend/src/App.jsx) | Add or drop files, switch search modes, open citations and revisit recent questions in the same tab. |
| Extraction | [app.py](app.py) · pypdf and python-docx | Keep PDF pages separate. Read DOCX paragraphs and table text, and decode TXT as UTF-8. |
| Chunking | `chunks()` | Use 160-word windows with 30 words of overlap to preserve context near boundaries. |
| Semantic search | [semantic.py](semantic.py) · Sentence Transformers and FAISS | Normalize 384-dimensional vectors. Exact inner-product search with `IndexFlatIP` then ranks by cosine similarity. Keep scores ≥ 0.25. |
| Keyword search | `retrieve()` · scikit-learn | Rank by TF-IDF cosine similarity over single words and adjacent word pairs. Keep positive scores. |
| Generation | `generate()` · HTTPX | Send the current question and numbered evidence to the selected model. Skip generation when no passages qualify. |

Each request selects **one** retrieval method. The semantic index cache reuses the two most recent passage collections, which avoids recomputing document embeddings on repeated questions. The app still uploads and parses the files with each request.

## API

Explore [FastAPI's interactive docs](http://127.0.0.1:8000/docs) while the server is running. Send `POST /ask` as `multipart/form-data`. Repeat the `files` field to include more than one document.

```sh
curl -F "files=@sample.txt" -F "question=Which device senses a motorcycle leaning?" -F "engine=semantic" -F "use_model=false" http://127.0.0.1:8000/ask
```

In Windows PowerShell, use `curl.exe` in place of `curl`.

| Field | Accepted values | Default |
| --- | --- | --- |
| `files` | 1–5 files, up to 5 MB each and 2,000 passages total | Required |
| `question` | Nonblank text, up to 500 characters | Required |
| `engine` | `semantic` or `keyword` | `semantic` |
| `use_model` | `true` or `false` | `true` for API clients. The UI initially sends `false`. |
| `provider` | `groq` or `ollama`, used only with generation enabled | `ollama` |

For a Groq request, replace `-F "use_model=false"` with `-F "use_model=true" -F "provider=groq"`. Never include your key in a browser request.

The response includes `engine`, `indexed`, `mode`, `answer` and `sources`. Each source has `file`, `page`, `section` and `text`. Semantic results also include `similarity`. A citation such as `[2]` refers to the second item in `sources`, which may come from any page.

## Tests

Run the following in the project virtual environment. On Windows, replace `python` with `.\.venv\Scripts\python.exe` if the environment is inactive.

```sh
npm --prefix frontend test
python -m unittest -v
python check_model.py
```

- [Frontend tests](frontend/documents.test.js) check file selection, size and count limits, request fields and history compatibility.
- [test_app.py](test_app.py) covers extraction, overlap, ranking, empty results, citation handling, index reuse and an unavailable search engine. The suite uses test doubles for embeddings and LLM output.
- [check_model.py](check_model.py) runs MiniLM and FAISS on two documents. It checks that a question about a car retrieves the passage about an automobile ahead of a weather report.
- [test_groq.py](test_groq.py) simulates provider responses and checks authentication errors, rate limits, source selection, citation validation and missing credentials. Tests use no live key.
- For a live check, follow [Generate with Groq](#generate-with-groq) or [Generate an answer locally](#generate-an-answer-locally).

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Home page returns 503 | Run `npm --prefix frontend ci` and `npm --prefix frontend run build` from the repository root, then restart FastAPI. |
| Semantic search unavailable | Confirm the dependencies installed and the first model download completed. Set `DOCLENS_MODEL` to a local Sentence Transformers model folder before starting the server, or select Keyword. |
| Groq unavailable or disabled | Confirm `GROQ_API_KEY` is set in the backend environment. Restart the server and refresh. If access is denied, check the key and model permissions. If rate limited, wait or switch to Search only. |
| Local model unavailable | Confirm Ollama is running at `127.0.0.1:11434` and run `ollama list`. To use another installed model, set `OLLAMA_MODEL` to its exact name and restart DocLens. |
| A scanned PDF returns no readable text | Run OCR first. Only pages with extractable text contribute passages. |
| A relevant passage is missing | Try the other search method. The semantic cutoff is a heuristic, and the encoder can truncate long token sequences. |

## Data handling and limits

The Python app is a **single-user localhost demo** for trusted documents. It has no authentication or per-user isolation. Keep it on the loopback interface.

- The browser stores the last 15 questions, responses, filenames and evidence in the tab's `sessionStorage`. **Clear history** removes those entries. Ask self-contained questions because earlier turns are excluded from the prompt.
- Uploads may use temporary disk storage. Restarting the server clears the in-memory passage and index cache. Reselect files after refreshing the page.
- The default models run locally after download. Search is tuned for English. Treat generated answers as suggestions and inspect the underlying evidence.
