"""
RepoMentor Core LangChain RAG & Personal Coding Mentor Engine

Product Philosophy: Simplify Repository Understanding
- Simple English First: Short sentences, step-by-step breakdowns, real-world analogies, zero gatekeeping jargon.
- 8-Part Beginner Repository Overview: What it is, Problem it solves, Target audience, Tech stack, Main features,
  Folder organization, Component harmony, and Local execution.
- Teacher-like Code Explanations: Explains what, why, and how with exact file responsibilities.
- Standard Answer Formatting:
  * What it means
  * How it works
  * Files involved
  * Simple example / Analogy
  * In short
"""

import os
import re
import math
import json
import zlib
import urllib.request
import urllib.error
from pathlib import Path
from html.parser import HTMLParser
from typing import List, Dict, Any, Optional
from collections import Counter
import numpy as np

# Load rag_service/.env automatically so GROQ_API_KEY is available regardless of working directory
_ENV_PATH = Path(__file__).resolve().parent / ".env"
if _ENV_PATH.exists():
    try:
        from dotenv import load_dotenv
        load_dotenv(dotenv_path=_ENV_PATH, override=False)
    except Exception:
        for _line in _ENV_PATH.read_text(encoding="utf-8", errors="ignore").splitlines():
            if "=" in _line and not _line.strip().startswith("#"):
                _k, _v = _line.split("=", 1)
                _k = _k.strip()
                _v = _v.strip().strip('"').strip("'")
                if _k and _k not in os.environ:
                    os.environ[_k] = _v

# LangChain Imports
from langchain_core.documents import Document
from langchain_core.embeddings import Embeddings
from langchain_core.document_loaders import BaseLoader
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_community.vectorstores import FAISS
from langchain_community.retrievers import BM25Retriever


TEACHER_SYSTEM_PROMPT = """You are RepoMentor, a clear and helpful coding assistant.
Answer ONLY what the user asked, using simple, plain English.

RULES:
1. Be direct and concise: answer the exact question immediately without filler.
2. Do NOT add forced sections like "How it works", "Files involved", "Analogy", or "Verified repository evidence" unless the user specifically asks for them.
3. Only mention file names or technical details when directly needed to answer the question.
4. Ground every claim in the provided repository code and never invent features."""


class SimpleHTMLTextExtractor(HTMLParser):
    """Clean HTML parser that extracts text while stripping scripts, styles, and tags."""
    def __init__(self):
        super().__init__()
        self.reset()
        self.strict = False
        self.convert_charrefs = True
        self.text_parts = []
        self.title_parts = []
        self.in_script = False
        self.in_style = False
        self.in_title = False

    def handle_starttag(self, tag, attrs):
        tag_lower = tag.lower()
        if tag_lower in ("script", "noscript"):
            self.in_script = True
        elif tag_lower == "style":
            self.in_style = True
        elif tag_lower == "title":
            self.in_title = True
        elif tag_lower in ("p", "div", "br", "h1", "h2", "h3", "h4", "li", "tr"):
            self.text_parts.append("\n")

    def handle_endtag(self, tag):
        tag_lower = tag.lower()
        if tag_lower in ("script", "noscript"):
            self.in_script = False
        elif tag_lower == "style":
            self.in_style = False
        elif tag_lower == "title":
            self.in_title = False
        elif tag_lower in ("p", "div", "h1", "h2", "h3", "h4", "li", "tr"):
            self.text_parts.append("\n")

    def handle_data(self, data):
        if self.in_script or self.in_style:
            return
        if self.in_title:
            self.title_parts.append(data.strip())
        else:
            text = data.strip()
            if text:
                self.text_parts.append(text + " ")

    def get_text(self) -> str:
        raw = "".join(self.text_parts)
        cleaned = re.sub(r"[ \t]+", " ", raw)
        cleaned = re.sub(r"\n\s*\n+", "\n\n", cleaned)
        return cleaned.strip()

    def get_title(self) -> str:
        return " ".join(self.title_parts).strip() or "Web Document"


class RepoWebLoader(BaseLoader):
    """LangChain Document Loader that crawls and ingests web URLs."""
    def __init__(self, web_path: str):
        self.web_path = web_path

    def load(self) -> List[Document]:
        try:
            req = urllib.request.Request(
                self.web_path,
                headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) RepoMentor-LangChain-Bot/1.0"}
            )
            with urllib.request.urlopen(req, timeout=6) as response:
                html_bytes = response.read(300_000)
                encoding = response.headers.get_content_charset() or "utf-8"
                html_text = html_bytes.decode(encoding, errors="replace")

            extractor = SimpleHTMLTextExtractor()
            extractor.feed(html_text)
            content = extractor.get_text()
            title = extractor.get_title()

            if not content:
                content = f"Web content loaded from {self.web_path} (No visible body text extracted)."

            return [Document(
                page_content=content,
                metadata={
                    "source": self.web_path,
                    "title": title,
                    "source_type": "website",
                    "file_path": f"WEB:{self.web_path}"
                }
            )]
        except Exception as e:
            return [Document(
                page_content=f"Attempted to fetch web document from {self.web_path}, but encountered: {str(e)}",
                metadata={"source": self.web_path, "error": str(e), "source_type": "website_error", "file_path": f"WEB:{self.web_path}"}
            )]


class LangChainSemanticEmbeddings(Embeddings):
    """
    Deterministic, code-aware 384-dimensional LangChain Embeddings model.
    Splits camelCase/snake_case identifiers and uses deterministic CRC32 hashing
    for exact cosine similarity in FAISS.
    """
    def __init__(self, dimension: int = 384):
        self.dimension = dimension

    @staticmethod
    def _tokenize(text: str) -> List[str]:
        raw_tokens = re.findall(r"[A-Za-z0-9_]{2,}", text)
        tokens: List[str] = []
        for tok in raw_tokens:
            lower = tok.lower()
            tokens.append(lower)
            # Split camelCase and snake_case into sub-tokens for better code-to-NL matching
            parts = re.sub(r"([a-z0-9])([A-Z])", r"\1 \2", tok).replace("_", " ").lower().split()
            if len(parts) > 1:
                tokens.extend(p for p in parts if len(p) >= 2)
        return tokens

    def _hash_vector(self, text: str) -> np.ndarray:
        vec = np.zeros(self.dimension, dtype=np.float32)
        words = self._tokenize(text)
        if not words:
            return vec

        term_freq = Counter(words)
        for word, freq in term_freq.items():
            b = word.encode("utf-8")
            h1 = zlib.crc32(b) % self.dimension
            h2 = zlib.crc32(b + b"_2") % self.dimension
            h3 = zlib.crc32(b + b"_3") % self.dimension
            weight = math.log1p(freq)
            vec[h1] += weight
            vec[h2] += weight * 0.5
            vec[h3] -= weight * 0.3

        norm = np.linalg.norm(vec)
        if norm > 0:
            vec /= norm
        return vec

    def embed_documents(self, texts: List[str]) -> List[List[float]]:
        return [self._hash_vector(t).tolist() for t in texts]

    def embed_query(self, text: str) -> List[float]:
        return self._hash_vector(text).tolist()


def try_call_llm(prompt: str, system_prompt: str = TEACHER_SYSTEM_PROMPT) -> Optional[str]:
    """Invoke external LLM provider if API key is present in environment."""
    groq_key = os.environ.get("GROQ_API_KEY")
    gemini_key = os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY")
    openai_key = os.environ.get("OPENAI_API_KEY")

    if groq_key:
        groq_model = os.environ.get("GROQ_MODEL", "openai/gpt-oss-120b")
        try:
            from groq import Groq
            client = Groq(api_key=groq_key)
            messages = [{"role": "system", "content": system_prompt}] if system_prompt else []
            messages.append({"role": "user", "content": prompt})
            resp = client.chat.completions.create(
                model=groq_model,
                messages=messages,
                temperature=0.3,
                max_tokens=2048
            )
            content = (resp.choices[0].message.content or "").strip()
            if content:
                return content
        except Exception:
            if groq_model != "llama-3.3-70b-versatile":
                try:
                    from groq import Groq
                    client = Groq(api_key=groq_key)
                    messages = [{"role": "system", "content": system_prompt}] if system_prompt else []
                    messages.append({"role": "user", "content": prompt})
                    resp = client.chat.completions.create(
                        model="llama-3.3-70b-versatile",
                        messages=messages,
                        temperature=0.3,
                        max_tokens=1600
                    )
                    content = (resp.choices[0].message.content or "").strip()
                    if content:
                        return content
                except Exception:
                    pass

    if gemini_key:
        try:
            from google import genai
            client = genai.Client(api_key=gemini_key)
            resp = client.models.generate_content(
                model="gemini-2.0-flash",
                contents=f"{system_prompt}\n\n{prompt}" if system_prompt else prompt
            )
            return resp.text
        except Exception:
            pass

    if openai_key:
        try:
            from openai import OpenAI
            client = OpenAI(api_key=openai_key)
            messages = [{"role": "system", "content": system_prompt}] if system_prompt else []
            messages.append({"role": "user", "content": prompt})
            resp = client.chat.completions.create(
                model="gpt-4o-mini",
                messages=messages,
                temperature=0.3,
                max_tokens=1200
            )
            return resp.choices[0].message.content
        except Exception:
            pass

    # Optional local Ollama support (free, zero API key if Ollama is running locally)
    ollama_model = os.environ.get("OLLAMA_MODEL", "llama3.2")
    try:
        req = urllib.request.Request(
            "http://127.0.0.1:11434/api/generate",
            data=json.dumps({
                "model": ollama_model,
                "prompt": f"{system_prompt}\n\n{prompt}" if system_prompt else prompt,
                "stream": False,
            }).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=4) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            if data.get("response"):
                return data["response"]
    except Exception:
        pass

    return None


class RagEngine:
    def __init__(self):
        self.embeddings = LangChainSemanticEmbeddings()
        self.text_splitter = RecursiveCharacterTextSplitter(
            chunk_size=550,
            chunk_overlap=110,
            separators=["\n\n", "\n", ";", " ", ""]
        )
        self.documents: List[Document] = []
        self.chunks: List[Document] = []
        self.vector_store: Optional[FAISS] = None
        self.bm25_retriever: Optional[BM25Retriever] = None
        self.metadata: Dict[str, Any] = {}
        self.loaded_urls: List[str] = []

    def load_website_url(self, url: str) -> Dict[str, Any]:
        """Fetch and index any external web URL using LangChain Website Loader."""
        loader = RepoWebLoader(url)
        web_docs = loader.load()
        if web_docs:
            self.loaded_urls.append(url)
            self.documents.extend(web_docs)
            web_chunks = self.text_splitter.split_documents(web_docs)
            self.chunks.extend(web_chunks)
            self._rebuild_indices()
            return {
                "status": "success",
                "url": url,
                "title": web_docs[0].metadata.get("title", "Web Page"),
                "chunks_added": len(web_chunks),
                "total_chunks": len(self.chunks)
            }
        return {"status": "error", "message": f"Unable to load content from {url}"}

    def index_repository(self, payload: Dict[str, Any]):
        """Index code, external GitHub intelligence, and web documents into FAISS and BM25."""
        self.documents = []
        self.chunks = []
        self.metadata = {
            "repository_name": payload.get("repository_name", "Repository"),
            "github_url": payload.get("github_repository_url") or payload.get("github_url", ""),
            "github_summary": payload.get("github_summary") or {},
            "project_overview": payload.get("project_overview") or {},
            "analysis": payload.get("analysis") or {},
            "guide": payload.get("guide") or {},
            "web_urls": payload.get("web_urls") or []
        }

        EXCLUDED_PATTERNS = [
            re.compile(r"(^|[/\\])(__pycache__|\.git|node_modules|\.next|dist|build|out|target|bin|obj|\.turbo|\.cache|\.idea|\.vscode|coverage|vendor)([/\\]|$)", re.IGNORECASE),
            re.compile(r"\.(pyc|pyo|pyd|exe|dll|so|dylib|class|jar|zip|tar|gz|7z)$", re.IGNORECASE),
            re.compile(r"\.(bin|pt|pth|onnx|safetensors|h5|pkl|ckpt|tflite)$", re.IGNORECASE),
            re.compile(r"\.(map|min\.js|min\.css)$", re.IGNORECASE),
            re.compile(r"(^|[/\\])(package-lock\.json|pnpm-lock\.yaml|yarn\.lock)$", re.IGNORECASE)
        ]

        def is_excluded_path(p: str) -> bool:
            return any(pat.search(p) for pat in EXCLUDED_PATTERNS)

        # 1. Ingest Source Code Files (excluding binaries, weights, and node_modules)
        files = payload.get("files", [])
        for file in files:
            path = file.get("file_path") or file.get("path") or ""
            content = file.get("file_content") or file.get("content") or ""
            if path and content.strip() and not is_excluded_path(path):
                lines = content.split("\n")
                line_count = len(lines)
                self.documents.append(Document(
                    page_content=content,
                    metadata={
                        "source": path,
                        "file_path": path,
                        "source_type": "source_code",
                        "start_line": 1,
                        "end_line": max(1, line_count),
                        "line_count": line_count
                    }
                ))

        # 2. Ingest Website URLs via Website Loader
        for url in self.metadata.get("web_urls", []):
            if url and url not in self.loaded_urls:
                loader = RepoWebLoader(url)
                self.documents.extend(loader.load())
                self.loaded_urls.append(url)

        # 3. Ingest Structured Overview Sections
        overview = self.metadata.get("project_overview") or {}
        for key, section in overview.items():
            if isinstance(section, dict):
                title = section.get("title", key.replace("_", " ").title())
                content = section.get("content", "")
                bullets = "\n- ".join(section.get("bullets", []))
                text = f"# {title}\n{content}\n- {bullets}" if bullets else f"# {title}\n{content}"
                if text.strip():
                    self.documents.append(Document(
                        page_content=text,
                        metadata={"source": f"OVERVIEW:{title}", "file_path": f"OVERVIEW:{title}", "source_type": "project_overview", "start_line": 1, "end_line": 20}
                    ))

        # 4. Ingest Route & API Catalogs
        analysis = self.metadata.get("analysis") or {}
        routes = analysis.get("routes_and_endpoints") or []
        if routes:
            routes_text = "# Detected API & Execution Routes\n" + "\n".join([f"- `{r}`" for r in routes])
            self.documents.append(Document(
                page_content=routes_text,
                metadata={"source": "CATALOG:Routes.md", "file_path": "CATALOG:Routes.md", "source_type": "routes", "start_line": 1, "end_line": max(1, len(routes))}
            ))

        # 5. Ingest Data Models
        models = analysis.get("data_models") or []
        if models:
            models_text = "# Detected Data Models & Schemas\n" + "\n".join([f"- `{m}`" for m in models])
            self.documents.append(Document(
                page_content=models_text,
                metadata={"source": "CATALOG:Models.md", "file_path": "CATALOG:Models.md", "source_type": "models", "start_line": 1, "end_line": max(1, len(models))}
            ))

        # 6. Split into Chunks with LangChain RecursiveCharacterTextSplitter and Preserve Line Numbers
        if self.documents:
            self.chunks = []
            for doc in self.documents:
                doc_text = doc.page_content
                doc_path = doc.metadata.get("file_path", "")
                doc_chunks = self.text_splitter.split_documents([doc])
                
                current_line = 1
                for c in doc_chunks:
                    chunk_text = c.page_content
                    # Calculate exact or approximate start line
                    idx = doc_text.find(chunk_text[:50]) if len(chunk_text) >= 50 else doc_text.find(chunk_text)
                    if idx != -1:
                        chunk_start_line = doc_text[:idx].count("\n") + 1
                    else:
                        chunk_start_line = current_line
                    
                    chunk_line_len = len(chunk_text.split("\n"))
                    chunk_end_line = chunk_start_line + max(0, chunk_line_len - 1)
                    
                    c.metadata["file_path"] = doc_path
                    c.metadata["source"] = doc_path
                    c.metadata["start_line"] = chunk_start_line
                    c.metadata["end_line"] = chunk_end_line
                    current_line = chunk_end_line
                    self.chunks.append(c)

        self._rebuild_indices()

    def _rebuild_indices(self):
        """Construct both FAISS Vector Store and BM25 Retriever for hybrid search."""
        if not self.chunks:
            self.vector_store = None
            self.bm25_retriever = None
            return

        try:
            self.vector_store = FAISS.from_documents(self.chunks, self.embeddings)
        except Exception:
            self.vector_store = None

        try:
            self.bm25_retriever = BM25Retriever.from_documents(self.chunks)
            self.bm25_retriever.k = 6
        except Exception:
            self.bm25_retriever = None

    @staticmethod
    def _query_terms(query: str) -> List[str]:
        stop_words = {
            "what", "where", "when", "which", "who", "whom", "whose", "why", "how",
            "does", "do", "did", "is", "are", "was", "were", "can", "could", "should",
            "would", "the", "a", "an", "and", "or", "in", "on", "at", "to", "for",
            "of", "with", "this", "that", "these", "those", "it", "its", "me", "my",
            "you", "your", "i", "am", "about", "explain", "tell", "show", "used", "use",
        }
        tokens = re.findall(r"[A-Za-z0-9_]{2,}", query.lower())
        return [t for t in tokens if t not in stop_words]

    def search_hybrid(self, query: str, top_k: int = 5) -> List[Dict[str, Any]]:
        """Multi-Algorithm Ensemble Retrieval: FAISS Cosine Sim + MMR + BM25 + File/Symbol Boost."""
        if not self.chunks:
            return []

        query_terms = self._query_terms(query)
        doc_scores: Dict[str, float] = Counter()
        doc_store: Dict[str, Document] = {}

        if self.vector_store:
            try:
                sim_results = self.vector_store.similarity_search_with_score(query, k=top_k * 3)
                for rank, (doc, _distance) in enumerate(sim_results):
                    doc_id = f"{doc.metadata.get('file_path','')}:{doc.metadata.get('start_line',1)}:{doc.page_content[:80]}"
                    doc_store[doc_id] = doc
                    doc_scores[doc_id] += 1.0 / (60.0 + rank)
            except Exception:
                pass

            try:
                mmr_results = self.vector_store.max_marginal_relevance_search(query, k=top_k, fetch_k=top_k * 3, lambda_mult=0.65)
                for rank, doc in enumerate(mmr_results):
                    doc_id = f"{doc.metadata.get('file_path','')}:{doc.metadata.get('start_line',1)}:{doc.page_content[:80]}"
                    doc_store[doc_id] = doc
                    doc_scores[doc_id] += 0.85 / (60.0 + rank)
            except Exception:
                pass

        if self.bm25_retriever:
            try:
                if hasattr(self.bm25_retriever, "invoke"):
                    bm25_results = self.bm25_retriever.invoke(query)
                else:
                    bm25_results = self.bm25_retriever.get_relevant_documents(query)
                for rank, doc in enumerate(bm25_results[:top_k * 3]):
                    doc_id = f"{doc.metadata.get('file_path','')}:{doc.metadata.get('start_line',1)}:{doc.page_content[:80]}"
                    doc_store[doc_id] = doc
                    doc_scores[doc_id] += 1.1 / (60.0 + rank)
            except Exception:
                pass

        # Exact filename, symbol, and keyword boost across all chunks so specific questions always find relevant code
        if query_terms:
            for chunk in self.chunks:
                fpath = (chunk.metadata.get("file_path") or "").lower()
                text_lower = chunk.page_content.lower()
                path_hits = sum(1 for t in query_terms if t in fpath)
                text_hits = sum(1 for t in query_terms if t in text_lower)
                if path_hits > 0 or text_hits > 0:
                    doc_id = f"{chunk.metadata.get('file_path','')}:{chunk.metadata.get('start_line',1)}:{chunk.page_content[:80]}"
                    doc_store[doc_id] = chunk
                    source_type = chunk.metadata.get("source_type", "source_code")
                    code_bonus = 0.015 if source_type == "source_code" else 0.0
                    doc_scores[doc_id] += (path_hits * 0.04) + (min(text_hits, 5) * 0.012) + code_bonus

        if not doc_scores:
            for i, chunk in enumerate(self.chunks[:top_k]):
                doc_id = f"{chunk.metadata.get('file_path','')}:{chunk.metadata.get('start_line',1)}:{chunk.page_content[:80]}"
                doc_store[doc_id] = chunk
                doc_scores[doc_id] = 1.0 / (i + 1)

        sorted_ids = sorted(doc_scores.keys(), key=lambda x: doc_scores[x], reverse=True)
        results = []
        seen_sources = Counter()

        for doc_id in sorted_ids:
            doc = doc_store[doc_id]
            source = doc.metadata.get("source", "Codebase")
            if seen_sources[source] >= 2 and len(seen_sources) > 1:
                continue
            seen_sources[source] += 1

            results.append({
                "score": round(doc_scores[doc_id] * 100, 2),
                "file_path": doc.metadata.get("file_path") or doc.metadata.get("source") or "Source",
                "start_line": doc.metadata.get("start_line", 1),
                "end_line": doc.metadata.get("end_line", len(doc.page_content.split("\n"))),
                "source_type": doc.metadata.get("source_type", "code"),
                "content": doc.page_content
            })
            if len(results) >= top_k:
                break

        return results

    def _explain_folder_structure(self, files: List[str], analysis: Dict[str, Any]) -> List[Dict[str, str]]:
        """Explain the important folders and files in plain teacher language with real responsibilities."""
        explanations = []
        seen = set()

        # Check entry points
        entry_points = analysis.get("entry_points") or []
        for ep in entry_points[:3]:
            if ep not in seen:
                seen.add(ep)
                explanations.append({
                    "path": ep,
                    "responsibility": "The main entry gate of the project. Execution starts here by loading settings, connecting routes, and starting the app."
                })

        # Check route / controller files
        for f in files:
            lower = f.lower()
            if any(k in lower for k in ["route", "controller", "api/"]) and f not in seen:
                seen.add(f)
                explanations.append({
                    "path": f,
                    "responsibility": "Handles incoming requests from users or other systems, decides what action to take, and returns the appropriate response."
                })
                break

        # Check models / schemas
        models = analysis.get("data_models") or []
        for m in models[:2]:
            if m not in seen:
                seen.add(m)
                explanations.append({
                    "path": m,
                    "responsibility": "Defines what information gets stored in the database (like user profiles or records) and checks that data is valid."
                })

        # Check frontend components / pages
        for f in files:
            lower = f.lower()
            if any(k in lower for k in ["page", "component", "view", "app.tsx", "main.tsx"]) and f not in seen:
                seen.add(f)
                explanations.append({
                    "path": f,
                    "responsibility": "Draws the visual screens, buttons, and layouts that users see and click in their web browser."
                })
                break

        # Check package manifests
        manifests = analysis.get("dependency_manifests") or []
        for mf in manifests[:2]:
            if mf not in seen:
                seen.add(mf)
                explanations.append({
                    "path": mf,
                    "responsibility": "The project recipe book. Lists every outside tool and library this application needs to run, along with start commands."
                })

        if not explanations:
            explanations = [
                {"path": "src/", "responsibility": "The heart of the application containing all custom business logic, visual components, and server endpoints."},
                {"path": "package.json", "responsibility": "Defines all project libraries, execution commands (like start and build), and version details."},
                {"path": "README.md", "responsibility": "The project welcome sign. Explains what the repository does and basic instructions for developers."}
            ]

        return explanations

    def generate_simplest_explanation(self, repo_name: str = "Repository", context: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        """
        Synthesizes the 8 Essential Repository Questions for beginners:
        1. What is this project?
        2. What problem does it solve?
        3. Who is this project useful for?
        4. Which technologies are used?
        5. What are the main features?
        6. How is the project organized? (Folder Responsibilities)
        7. How do the different parts work together?
        8. How can someone run this project locally?
        """
        if context:
            self.index_repository(context)

        overview = self.metadata.get("project_overview") or {}
        summary_obj = self.metadata.get("github_summary") or {}
        analysis = self.metadata.get("analysis") or {}

        display_name = repo_name.replace("-", " ").replace("_", " ").title()

        # 1. What is this project? (Use TextRank on README + overview when available for clearest plain-English sentences)
        what_is = overview.get("what_the_project_is", {}).get("content") or summary_obj.get("project_description") or f"{display_name} is an application built to help users work with software workflows simply."
        readme_docs = [d.page_content for d in self.documents if "readme" in (d.metadata.get("file_path") or "").lower()]
        if readme_docs and not summary_obj.get("project_description"):
            cleaned_readme = re.sub(r"```[\s\S]*?```", " ", readme_docs[0])
            cleaned_readme = re.sub(r"^#+\s+.*$", " ", cleaned_readme, flags=re.MULTILINE)
            cleaned_readme = re.sub(r"!\[[^\]]*\]\([^)]*\)|<[^>]+>|https?://\S+", " ", cleaned_readme)
            sentences = [
                re.sub(r"\s+", " ", s).strip()
                for s in re.split(r"(?<=[.!?])\s+", cleaned_readme)
                if 30 <= len(s.strip()) <= 240 and not s.strip().startswith(("$", "npm ", "pip ", "git "))
            ]
            if len(sentences) >= 2:
                vecs = np.array(self.embeddings.embed_documents(sentences[:20]), dtype=np.float32)
                sim = vecs @ vecs.T
                scores = sim.sum(axis=1)
                top_idx = sorted(np.argsort(-scores)[:2].tolist())
                extracted = " ".join(sentences[i] for i in top_idx)
                if len(extracted) > 40:
                    what_is = extracted

        # Full 8-part guided synthesis powered by Groq LLM when configured
        llm_guide_raw = try_call_llm(
            f"""Create a beginner-friendly 8-part repository guide for "{display_name}" grounded strictly in the provided repository structure and code.
Technologies: {', '.join(analysis.get('technologies') or [])}
Entry points: {', '.join(analysis.get('entry_points') or [])}
Manifests: {', '.join(analysis.get('dependency_manifests') or [])}
Files sample: {', '.join([c.metadata.get('file_path', '') for c in self.chunks[:40]])}
Context summary: {what_is}

Return ONLY valid JSON with keys:
what_is_this_project, problem_it_solves, who_is_it_for, technologies_used ([{{name, reason}}]), main_features ([str]), folder_explanations ([{{path, responsibility}}]), how_parts_work_together ([{{step, title, explanation}}]), how_to_run_locally ([{{step, command, explanation}}]).""",
            system_prompt="You explain software in clear, simple everyday English using ONLY facts present in the repository. Return valid JSON only."
        )
        llm_guide: Dict[str, Any] = {}
        if llm_guide_raw:
            try:
                _cleaned = re.sub(r"^```(?:json)?\s*|\s*```$", "", llm_guide_raw.strip(), flags=re.IGNORECASE)
                _m = re.search(r"\{[\s\S]*\}", _cleaned)
                if _m:
                    _parsed = json.loads(_m.group(0))
                    if isinstance(_parsed, dict):
                        llm_guide = _parsed
            except Exception:
                llm_guide = {}

        if isinstance(llm_guide.get("what_is_this_project"), str) and len(llm_guide["what_is_this_project"].strip()) > 20:
            what_is = llm_guide["what_is_this_project"].strip()
        if isinstance(llm_guide.get("problem_it_solves"), str) and len(llm_guide["problem_it_solves"].strip()) > 15:
            overview.setdefault("problem_it_solves", {})["content"] = llm_guide["problem_it_solves"].strip()
        if isinstance(llm_guide.get("who_is_it_for"), str) and len(llm_guide["who_is_it_for"].strip()) > 15:
            overview.setdefault("target_users", {})["content"] = llm_guide["who_is_it_for"].strip()

        # 2. What problem does it solve?
        problem = overview.get("problem_it_solves", {}).get("content") or "It eliminates manual busywork, simplifies complex developer workflows, and provides an organized system for managing tasks without confusion."

        # 3. Who is this project useful for?
        audience = overview.get("target_users", {}).get("content") or "Developers, students, open-source contributors, and teams looking for an organized and reliable software solution."

        # 4. Which technologies are used?
        raw_tech = analysis.get("technologies") or []
        if not raw_tech and summary_obj.get("language"):
            raw_tech.append(summary_obj["language"])
        if not raw_tech:
            raw_tech = ["TypeScript", "React", "Node.js"]

        tech_with_reasons = []
        for t in raw_tech[:6]:
            t_lower = t.lower()
            if "react" in t_lower:
                tech_with_reasons.append({"name": t, "reason": "Builds interactive user interface components in the browser."})
            elif "node" in t_lower or "express" in t_lower or "fastapi" in t_lower:
                tech_with_reasons.append({"name": t, "reason": "Powers the background server to handle requests and calculate results."})
            elif "typescript" in t_lower:
                tech_with_reasons.append({"name": t, "reason": "Ensures code accuracy by catching typos and bugs before the code runs."})
            elif "python" in t_lower:
                tech_with_reasons.append({"name": t, "reason": "Handles data processing, artificial intelligence, and background utilities."})
            elif "mongo" in t_lower or "postgres" in t_lower or "sql" in t_lower:
                tech_with_reasons.append({"name": t, "reason": "Stores records permanently so user data is never lost."})
            else:
                tech_with_reasons.append({"name": t, "reason": "Supports the core application workflow and system libraries."})

        # 5. What are the main features?
        features = []
        if overview.get("key_features", {}).get("bullets"):
            features = [re.sub(r"^[-*+]\s*", "", b) for b in overview["key_features"]["bullets"][:6]]
        if not features:
            routes = analysis.get("routes_and_endpoints") or []
            if routes:
                features = [f"Provides an operation for `{r}`." for r in routes[:5]]
            else:
                features = [
                    "User-friendly web views to inspect and interact with the application.",
                    "Backend routing layer to validate data and process operations safely.",
                    "Structured configuration to run and deploy the software with predictable behavior."
                ]

        # 6. How is the project organized? (Folder Responsibilities - Requirement 3)
        files_indexed = [c.metadata.get("file_path", "") for c in self.chunks]
        folder_explanations = self._explain_folder_structure(files_indexed, analysis)

        # 7. How do the different parts work together? (Derived from actual repo architecture)
        parts_harmony = []
        ui_files = analysis.get("ui_files") or []
        entry_points = analysis.get("entry_points") or []
        routes = analysis.get("routes_and_endpoints") or []
        services = analysis.get("service_files") or []
        models = analysis.get("data_models") or []

        if ui_files:
            parts_harmony.append({
                "step": len(parts_harmony) + 1,
                "title": "User Interface",
                "explanation": f"UI components ({', '.join(ui_files[:3])}) render screens and capture user actions."
            })
        if entry_points:
            parts_harmony.append({
                "step": len(parts_harmony) + 1,
                "title": "Application Entry",
                "explanation": f"Execution initializes in {', '.join(entry_points[:2])}, loading environment config and wiring modules."
            })
        if routes:
            parts_harmony.append({
                "step": len(parts_harmony) + 1,
                "title": "Routing & API Layer",
                "explanation": f"Endpoints ({', '.join(routes[:3])}) validate incoming payloads and dispatch requests."
            })
        if services:
            parts_harmony.append({
                "step": len(parts_harmony) + 1,
                "title": "Service & Business Logic",
                "explanation": f"Core modules ({', '.join(services[:3])}) process data, call integrations, and compute results."
            })
        if models:
            parts_harmony.append({
                "step": len(parts_harmony) + 1,
                "title": "Data Models & Persistence",
                "explanation": f"Schemas ({', '.join(models[:3])}) define record structure and store state."
            })
        if not parts_harmony:
            parts_harmony = [
                {"step": 1, "title": "Entry & Config", "explanation": f"Modules in {repo_name} load configuration from project manifests."},
                {"step": 2, "title": "Core Execution", "explanation": "Source modules process inputs and return computed outputs."}
            ]

        # 8. How can someone run this project locally? (Derived from detected manifests & scripts)
        pkg_scripts = analysis.get("package_scripts") or {}
        manifests = analysis.get("dependency_manifests") or []
        has_python = any(m.endswith(("requirements.txt", "pyproject.toml")) for m in manifests)
        has_node = any(m.endswith("package.json") for m in manifests)
        install_cmd = "npm install" if has_node and not has_python else ("pip install -r requirements.txt" if has_python and not has_node else "npm install  # and/or pip install -r requirements.txt")
        run_cmd = next(iter(pkg_scripts.values()), "npm run dev" if has_node else ("python main.py" if has_python else "See project README"))

        local_run_steps = [
            {
                "step": 1,
                "command": f"git clone {self.metadata.get('github_url') or '<repository-url>'}",
                "explanation": "Clone the repository to your local machine."
            },
            {
                "step": 2,
                "command": install_cmd,
                "explanation": f"Install dependencies declared in {', '.join(manifests[:2]) or 'the project manifest'}."
            },
            {
                "step": 3,
                "command": run_cmd,
                "explanation": f"Start {display_name} using the project's detected entry/dev command."
            }
        ]

        core_parts = []
        if ui_files:
            core_parts.append({"name": "Frontend UI", "explanation": f"{len(ui_files)} UI files including {', '.join(ui_files[:2])}."})
        if routes or services:
            core_parts.append({"name": "Backend & Services", "explanation": f"{len(routes)} endpoints and {len(services)} service modules."})
        if models:
            core_parts.append({"name": "Data Models", "explanation": f"Schemas defined in {', '.join(models[:2])}."})
        if not core_parts:
            core_parts.append({"name": "Core Modules", "explanation": f"{len(self.chunks)} indexed chunks across {repo_name}."})

        return {
            "title": f"Beginner Guide to {display_name}",
            "headline": what_is,
            # The 8 Core Questions
            "what_is_this_project": what_is,
            "problem_it_solves": problem,
            "who_is_it_for": audience,
            "technologies_used": tech_with_reasons,
            "main_features": features,
            "folder_explanations": folder_explanations,
            "how_parts_work_together": parts_harmony,
            "how_to_run_locally": local_run_steps,
            # Metadata & Compatibility
            "tech_stack": [t["name"] for t in tech_with_reasons],
            "entry_points": entry_points or (files_indexed[:1] if files_indexed else ["README.md"]),
            "core_parts": core_parts,
            "how_data_flows": [p["explanation"] for p in parts_harmony],
            "total_files_indexed": len(self.chunks),
            "loaded_urls": self.loaded_urls,
            "free_guarantee": "Grounded in static code analysis and LangChain FAISS + BM25 retrieval."
        }

    def answer_query(self, query: str, repo_name: str = "Repository", context: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        """
        Answers user questions using the requested Teacher Structure:
        - What it means
        - How it works
        - Files involved
        - Simple example / Analogy
        - In short
        """
        if context:
            self.index_repository(context)

        retrieved = self.search_hybrid(query, top_k=5)
        query_lower = query.lower()
        top_file = retrieved[0]["file_path"] if retrieved else "the codebase"

        # 1. LLM Generation if Key is Provided
        snippets = "\n\n".join([f"[{r['file_path']} lines {r['start_line']}-{r['end_line']}]:\n{r['content']}" for r in retrieved[:4]])
        prompt = f"""User Question: {query}
Repository Name: {repo_name}
Relevant Code Context:
{snippets}

Answer ONLY what the user asked in clear, simple plain English.
Do not include "How it works", "Files involved", "Analogy", or "Code evidence" sections unless the user asked for them. Keep your answer focused, direct, and easy to read."""
        llm_answer = try_call_llm(prompt, TEACHER_SYSTEM_PROMPT)
        if llm_answer and len(llm_answer.strip()) > 20:
            return {
                "answer": llm_answer.strip(),
                "simplest_explanation": "",
                "sources": [],
                "model_mode": "teacher_llm_rag",
                "query": query
            }

        # 2. Evidence-Driven Local RAG Synthesis (Grounded in retrieved chunks, never generic boilerplate)
        analysis = self.metadata.get("analysis") or {}
        overview = self.metadata.get("project_overview") or {}
        query_terms = self._query_terms(query)

        def extract_chunk_details(chunk: Dict[str, Any]) -> Dict[str, Any]:
            content = chunk.get("content", "")
            lines = content.splitlines()
            symbols = re.findall(
                r"(?:export\s+(?:async\s+)?(?:function|const|class|type|interface)|(?:async\s+)?def|class)\s+([A-Za-z0-9_]+)",
                content,
            )
            routes_found = re.findall(
                r"(?:app|router)\.(get|post|put|patch|delete)\s*\(\s*[`'\"]([^`'\"]+)",
                content,
                flags=re.IGNORECASE,
            )
            scored_lines = []
            for idx, line in enumerate(lines):
                stripped = line.strip()
                if not stripped:
                    continue
                low = stripped.lower()
                hits = sum(1 for t in query_terms if t in low)
                if hits > 0:
                    scored_lines.append((hits, idx, stripped))
            scored_lines.sort(key=lambda x: x[0], reverse=True)
            best_lines = [item[2] for item in scored_lines[:4]] or [l.strip() for l in lines if l.strip()][:4]
            return {
                "symbols": list(dict.fromkeys(symbols))[:6],
                "routes": [f"{m.upper()} {p}" for m, p in routes_found][:4],
                "best_lines": best_lines,
            }

        if not retrieved:
            answer = f"No indexed source files were available yet to answer \"{query}\" for {repo_name}. Open the repository overview first so the files can be indexed."
        else:
            top_chunk = retrieved[0]
            top_details = extract_chunk_details(top_chunk)
            top_symbols = top_details["symbols"]
            top_routes = top_details["routes"]

            if any(k in query_lower for k in ["explain this project", "what is this project", "what does this do", "like i am 5"]):
                answer = overview.get("what_the_project_is", {}).get("content") or f"{repo_name} is implemented across {len(self.documents)} indexed files."
            else:
                details_parts = []
                if top_symbols:
                    details_parts.append(f"defines {', '.join(top_symbols[:4])}")
                if top_routes:
                    details_parts.append(f"handles {', '.join(top_routes[:3])}")
                detail_text = " and ".join(details_parts) if details_parts else "contains the relevant implementation"
                matched_line = top_details["best_lines"][0][:140] if top_details["best_lines"] else ""
                answer = f"In {repo_name}, this is handled in `{top_file}` (lines {top_chunk['start_line']}–{top_chunk['end_line']}), which {detail_text}."
                if matched_line:
                    answer += f"\n\nKey line: `{matched_line}`"

        return {
            "answer": answer,
            "simplest_explanation": "",
            "sources": [],
            "model_mode": "teacher_local_rag",
            "query": query
        }


    def simplify_overview(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        """Use Groq GPT-OSS 120B (when configured) to generate an ultra-simple, beginner-friendly JSON overview."""
        repo_name = payload.get("repository_name", "Repository")
        description = payload.get("description") or ""
        language = payload.get("language") or ""
        readme = (payload.get("readme") or "")[:3000]
        analysis = payload.get("analysis") or {}
        files = payload.get("files") or []
        file_snippets = "\n".join(
            f"- {f.get('file_path')}: {(f.get('file_content') or '')[:400].replace(chr(10), ' ')}"
            for f in files[:10]
            if f.get("file_path")
        )

        prompt = f"""Explain the GitHub repository "{repo_name}" in the SIMPLEST possible plain English so a complete beginner can understand it immediately.
Avoid technical jargon, raw HTTP method strings, or complex wording.

Repository metadata:
- Description: {description}
- Primary language: {language}
- Technologies: {', '.join(analysis.get('technologies') or [])}
- Entry points: {', '.join(analysis.get('entry_points') or [])}
- Routes count: {len(analysis.get('routes_and_endpoints') or [])}
- Data models: {', '.join(analysis.get('data_models') or [])}

README excerpt:
{readme}

Key source file excerpts:
{file_snippets}

Return ONLY valid JSON with these exact keys (no markdown fences, no asterisks, no backticks, no step prefixes like "Step 1:" or "1.", just clean plain-English sentences):
{{
  "what_it_does": "2 simple, friendly sentences explaining what this project does for a user.",
  "problem_it_solves": "1-2 simple sentences explaining what problem it solves.",
  "who_it_is_for": "1-2 simple sentences explaining who benefits from this project.",
  "how_it_works_steps": [
    "Plain English sentence for the first step",
    "Plain English sentence for the second step",
    "Plain English sentence for the third step",
    "Plain English sentence for the fourth step"
  ],
  "key_features": [
    "Simple feature 1",
    "Simple feature 2",
    "Simple feature 3",
    "Simple feature 4"
  ]
}}"""
        raw = try_call_llm(
            prompt,
            system_prompt="You are RepoMentor. Output ONLY valid JSON. Use the simplest, clearest everyday English with zero jargon or markdown symbols."
        )
        if raw:
            try:
                cleaned = re.sub(r"^```(?:json)?\s*|\s*```$", "", raw.strip(), flags=re.IGNORECASE)
                match = re.search(r"\{[\s\S]*\}", cleaned)
                if match:
                    parsed = json.loads(match.group(0))
                    if isinstance(parsed, dict) and parsed.get("what_it_does"):
                        def _clean_item(val: Any) -> str:
                            s = str(val or "").strip()
                            s = re.sub(r"^[\s*•\-]+", "", s)
                            s = re.sub(r"^(?:step\s*\d+\s*[:.)\-–—]*|\d+\s*[.)\-–—]+)\s*", "", s, flags=re.IGNORECASE)
                            s = re.sub(r"[*_`#]", "", s)
                            return re.sub(r"\s+", " ", s).strip()

                        if isinstance(parsed.get("how_it_works_steps"), list):
                            parsed["how_it_works_steps"] = [_clean_item(x) for x in parsed["how_it_works_steps"] if _clean_item(x)]
                        if isinstance(parsed.get("key_features"), list):
                            parsed["key_features"] = [_clean_item(x) for x in parsed["key_features"] if _clean_item(x)]
                        for k in ("what_it_does", "problem_it_solves", "who_it_is_for"):
                            if isinstance(parsed.get(k), str):
                                parsed[k] = _clean_item(parsed[k])
                        return {"ok": True, "model": os.environ.get("GROQ_MODEL", "openai/gpt-oss-120b"), "overview": parsed}
            except Exception:
                pass
        return {"ok": False}

# Global singleton engine
rag_instance = RagEngine()

if __name__ == "__main__":
    import sys
    try:
        raw_input = sys.stdin.read()
        if raw_input.strip():
            data = json.loads(raw_input)
            action = data.get("action", "query")
            payload = data.get("payload", {})
            repo_name = payload.get("repository_name", "Repository")

            if action == "simplify_overview":
                print(json.dumps(rag_instance.simplify_overview(payload)))
                sys.exit(0)

            rag_instance.index_repository(payload)

            if action == "load_url":
                target_url = payload.get("url", "")
                res = rag_instance.load_website_url(target_url)
                print(json.dumps(res))
            elif action == "query":
                q = payload.get("query", "")
                result = rag_instance.answer_query(q, repo_name)
                print(json.dumps(result))
            else:
                result = rag_instance.generate_simplest_explanation(repo_name)
                print(json.dumps(result))
    except Exception as e:
        sys.stderr.write(f"Error in LangChain rag_engine: {str(e)}\n")
        sys.exit(1)
