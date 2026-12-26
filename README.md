# DocLens

**Ask a question about your files, then check the passage behind the answer.** DocLens is a local retrieval-augmented generation (RAG) app for PDF, DOCX and TXT documents. Compare semantic search with keyword search, or use a local language model to turn the retrieved passages into an answer with numbered citations.

[Quick start](#quick-start) · [Try the demo](#try-the-demo) · [How it works](#how-it-works) · [API](#api) · [Tests](#tests) · [Troubleshooting](#troubleshooting)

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

Use **Python 3.11 or 3.12** and Git. The web interface runs directly from FastAPI. No frontend build or paid API key is required.

```sh
git clone https://github.com/PrajwalPV19/DocLens.git
cd DocLens
```

If you downloaded a ZIP, extract it and open a terminal in the folder containing `app.py` instead.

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

## Try the demo

1. Click **Try a sample** and uncheck **Generate with Ollama**. Leave **Semantic** selected.
2. Press **Ask**. The first semantic search downloads [all-MiniLM-L6-v2](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2). Open **View evidence** and find the sensor measurements.
3. Change the question to *Which device senses a motorcycle leaning?* Run it once with **Semantic** and once with **Keyword**. Compare the two entries under **Recent questions**.
4. Upload your own documents. For PDFs, the evidence includes the page number. DOCX and TXT results use passage numbers.

### Generate an answer locally

Install [Ollama](https://ollama.com/download), start it and run this command in a second terminal.

```sh
ollama pull qwen2.5:3b
```

Enable **Generate with Ollama** and try the original sample question, *What does the MPU-6050 sensor measure?* Look for a **Generated answer** that cites `[1]`. Open the evidence to check both measurements.

If Ollama is unavailable or the answer has missing or out-of-range citation numbers, DocLens displays the retrieved passages with a status message. Citation checks verify the reference numbers. You still need to check whether the passages support each claim.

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
    R --> L["Optional generation with Ollama"]
    L --> C["Check citation numbers"]
    C --> A["Cited answer or search status"]
```

| Stage | Implementation | Design choice |
| --- | --- | --- |
| Extraction | [app.py](app.py) · pypdf and python-docx | Keep PDF pages separate. Read DOCX paragraphs and table text, and decode TXT as UTF-8. |
| Chunking | `chunks()` | Use 160-word windows with 30 words of overlap to preserve context near boundaries. |
| Semantic search | [semantic.py](semantic.py) · Sentence Transformers and FAISS | Normalize 384-dimensional vectors. Exact inner-product search with `IndexFlatIP` then ranks by cosine similarity. Keep scores ≥ 0.25. |
| Keyword search | `retrieve()` · scikit-learn | Rank by TF-IDF cosine similarity over single words and adjacent word pairs. Keep positive scores. |
| Generation | `generate()` · HTTPX and Ollama | Send the current question and numbered evidence to the local model. Skip generation when no passages qualify. |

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
| `use_model` | `true` or `false` | `true` |

The response includes `engine`, `indexed`, `mode`, `answer` and `sources`. Each source has `file`, `page`, `section` and `text`. Semantic results also include `similarity`. A citation such as `[2]` refers to the second item in `sources`, which may come from any page.

## Tests

Run the following in the project virtual environment. On Windows, replace `python` with `.\.venv\Scripts\python.exe` if the environment is inactive.

```sh
python -m unittest -v
python check_model.py
```

- [test_app.py](test_app.py) covers extraction, overlap, ranking, empty results, citation handling, index reuse and an unavailable search engine. The suite uses test doubles for embeddings and LLM output.
- [check_model.py](check_model.py) runs MiniLM and FAISS on two documents. It checks that a question about a car retrieves the passage about an automobile ahead of a weather report.
- To check live generation, follow [Generate an answer locally](#generate-an-answer-locally). Neither automated command requires Ollama.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Semantic search unavailable | Confirm the dependencies installed and the first model download completed. Set `DOCLENS_MODEL` to a local Sentence Transformers model folder before starting the server, or select Keyword. |
| Local model unavailable | Confirm Ollama is running at `127.0.0.1:11434` and run `ollama list`. To use another installed model, set `OLLAMA_MODEL` to its exact name and restart DocLens. |
| A scanned PDF returns no readable text | Run OCR first. Only pages with extractable text contribute passages. |
| A relevant passage is missing | Try the other search method. The semantic cutoff is a heuristic, and the encoder can truncate long token sequences. |

## Data handling and limits

DocLens is a **single-user localhost demo** for trusted documents. It has no authentication or per-user isolation. Keep it on the loopback interface.

- The browser stores the last 15 questions, responses, filenames and evidence in the tab's `sessionStorage`. **Clear history** removes those entries. Ask self-contained questions because earlier turns are excluded from the prompt.
- Uploads may use temporary disk storage. Restarting the server clears the in-memory passage and index cache. Reselect files after refreshing the page.
- The default models run locally after download. Search is tuned for English. Treat generated answers as suggestions and inspect the underlying evidence.
