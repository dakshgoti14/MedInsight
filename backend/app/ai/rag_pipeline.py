"""
MedInsight RAG Pipeline — LangChain 1.x / LCEL implementation.

Vector store  : ChromaDB (local, persistent, no server)
Embeddings    : OpenAI text-embedding-3-small  (or mock when key absent)
LLM           : OpenAI gpt-4o-mini             (or mock when key absent)
Text splitter : RecursiveCharacterTextSplitter
"""
import logging
import uuid
from typing import Any, Dict, List, Optional

from langchain_core.documents import Document
from langchain_core.output_parsers import StrOutputParser
from langchain_core.runnables import RunnablePassthrough, RunnableLambda
from langchain_text_splitters import RecursiveCharacterTextSplitter

from app.core.config import settings
from app.core.vector_db import get_or_create_collection, get_chroma_client
from app.ai.prompts import SUMMARY_PROMPT, RAG_PROMPT, RISK_PROMPT, DOCUMENT_INSIGHTS_PROMPT, MEDICAL_VALIDATION_PROMPT

logger = logging.getLogger(__name__)

# ── Mock responses (used when OPENAI_API_KEY is absent) ──────────────────────
_MOCK_SUMMARY = (
    "Patient presents with a history of Type 2 Diabetes Mellitus (HbA1c 7.8%) "
    "and essential hypertension managed with Metformin 1000 mg and Lisinopril 10 mg. "
    "Recent post-operative recovery from laparoscopic cholecystectomy is progressing "
    "normally. Vitals are stable; follow-up in 4 weeks recommended."
)
_MOCK_CHAT = (
    "Based on the available records, the patient's latest HbA1c is 7.8% and blood "
    "pressure is well-controlled at 128/82 mmHg. ⚠️ Always verify critical clinical "
    "information independently. (Mock response — configure OPENAI_API_KEY for live AI)"
)
_MOCK_RISK = {"risk_level": "medium", "risk_score": 0.45, "factors": ["T2DM", "HTN"]}
_MOCK_DOCUMENT_INSIGHTS = (
    "DOCUMENT TYPE: Lab Report (Mock)\n\n"
    "KEY FINDINGS:\n"
    "- HbA1c: 7.8% (elevated, above target <7.0%)\n"
    "- Fasting glucose: 142 mg/dL (elevated, normal <100 mg/dL)\n"
    "- Total cholesterol: 198 mg/dL (borderline)\n\n"
    "ABNORMAL / CRITICAL VALUES:\n"
    "- HbA1c 7.8% — above recommended target for Type 2 Diabetes management\n"
    "- Fasting glucose 142 mg/dL — consistent with poorly controlled diabetes\n\n"
    "CLINICAL IMPLICATIONS:\n"
    "The elevated HbA1c and fasting glucose indicate suboptimal glycemic control, "
    "suggesting the current diabetes regimen may need adjustment. Continued monitoring "
    "and possible medication titration are warranted.\n\n"
    "RECOMMENDATIONS:\n"
    "- Review and potentially increase Metformin dosage or add a second-line agent\n"
    "- Repeat HbA1c in 3 months to assess treatment response\n"
    "- Refer to endocrinology if targets are not met\n\n"
    "(Mock response — configure OPENAI_API_KEY for live AI analysis)"
)


class MedInsightRAGPipeline:
    """
    End-to-end RAG pipeline:
      ingest  → chunk → embed → store in ChromaDB
      query   → embed → retrieve → LLM → structured response
    """

    def __init__(self) -> None:
        # Priority: Gemini > OpenAI > Ollama (local) > mock
        self._use_gemini = bool(settings.GOOGLE_API_KEY)
        self._use_openai = bool(settings.OPENAI_API_KEY) and not self._use_gemini
        self._use_ollama = bool(settings.OLLAMA_BASE_URL) and not self._use_gemini and not self._use_openai
        self.is_configured = self._use_gemini or self._use_openai or self._use_ollama

        self.collection_name = "patient_records"
        self.collection = get_or_create_collection(self.collection_name)

        self.text_splitter = RecursiveCharacterTextSplitter(
            chunk_size=800,
            chunk_overlap=100,
            length_function=len,
        )

        if self._use_gemini:
            self._init_gemini()
        elif self._use_openai:
            self._init_openai()
        elif self._use_ollama:
            self._init_ollama()
        else:
            logger.warning("No AI backend configured — RAG pipeline running in mock mode.")

    # ── Initialise Google Gemini components (free tier) ───────────────────────

    def _init_gemini(self) -> None:
        from langchain_google_genai import ChatGoogleGenerativeAI, GoogleGenerativeAIEmbeddings
        from langchain_chroma import Chroma

        self.embeddings = GoogleGenerativeAIEmbeddings(
            model=settings.GEMINI_EMBEDDING_MODEL,
            google_api_key=settings.GOOGLE_API_KEY,
        )
        self.llm = ChatGoogleGenerativeAI(
            model=settings.GEMINI_MODEL,
            temperature=0,
            google_api_key=settings.GOOGLE_API_KEY,
        )
        self.vector_store = Chroma(
            collection_name=self.collection_name,
            embedding_function=self.embeddings,
            client=get_chroma_client(),
        )
        logger.info("RAG pipeline initialised with Google Gemini (%s) + ChromaDB.", settings.GEMINI_MODEL)

    # ── Initialise OpenAI components (fallback) ───────────────────────────────

    def _init_openai(self) -> None:
        from langchain_openai import OpenAIEmbeddings, ChatOpenAI
        from langchain_chroma import Chroma

        self.embeddings = OpenAIEmbeddings(
            model=settings.EMBEDDING_MODEL,
            openai_api_key=settings.OPENAI_API_KEY,
        )
        self.llm = ChatOpenAI(
            model=settings.OPENAI_MODEL,
            temperature=0,
            openai_api_key=settings.OPENAI_API_KEY,
        )
        self.vector_store = Chroma(
            collection_name=self.collection_name,
            embedding_function=self.embeddings,
            client=get_chroma_client(),
        )
        logger.info("RAG pipeline initialised with OpenAI (%s) + ChromaDB.", settings.OPENAI_MODEL)

    # ── Initialise Ollama / Llama (local, no API key needed) ──────────────────

    def _init_ollama(self) -> None:
        from langchain_ollama import OllamaLLM, OllamaEmbeddings
        from langchain_chroma import Chroma

        self.embeddings = OllamaEmbeddings(
            model=settings.OLLAMA_EMBEDDING_MODEL,
            base_url=settings.OLLAMA_BASE_URL,
        )
        self.llm = OllamaLLM(
            model=settings.OLLAMA_MODEL,
            base_url=settings.OLLAMA_BASE_URL,
            temperature=0,
        )
        self.vector_store = Chroma(
            collection_name=self.collection_name,
            embedding_function=self.embeddings,
            client=get_chroma_client(),
        )
        logger.info("RAG pipeline initialised with Ollama (%s) + ChromaDB.", settings.OLLAMA_MODEL)

    # ── Public API ────────────────────────────────────────────────────────────

    async def ingest_clinical_document(
        self, text: str, metadata: dict
    ) -> Dict[str, Any]:
        """Chunk, embed, and store a clinical document in the vector store."""
        if not self.is_configured:
            logger.info("Mock ingest for patient %s", metadata.get("patient_id"))
            return {"status": "success", "chunk_count": 3, "mock": True}

        chunks = self.text_splitter.split_text(text)
        documents = [
            Document(
                page_content=chunk,
                metadata={**metadata, "chunk_id": str(uuid.uuid4())},
            )
            for chunk in chunks
        ]
        # add_documents is synchronous in langchain-chroma — run in executor
        import asyncio
        loop = asyncio.get_event_loop()
        await loop.run_in_executor(None, self.vector_store.add_documents, documents)

        logger.info(
            "Ingested %d chunks for patient %s", len(chunks), metadata.get("patient_id")
        )
        return {"status": "success", "chunk_count": len(chunks), "mock": False}

    async def generate_clinical_summary(self, patient_id: int) -> str:
        """Retrieve all docs for a patient and produce a clinical summary via LLM."""
        if not self.is_configured:
            return _MOCK_SUMMARY

        import asyncio

        # Retrieve up to 10 chunks for this patient
        results = await asyncio.get_event_loop().run_in_executor(
            None,
            lambda: self.vector_store.similarity_search(
                "patient medical history summary",
                k=10,
                filter={"patient_id": patient_id},
            ),
        )

        if not results:
            return "No clinical records have been indexed for this patient yet."

        context = "\n\n---\n\n".join(d.page_content for d in results)

        # LCEL chain: prompt → LLM → string output
        chain = SUMMARY_PROMPT | self.llm | StrOutputParser()
        response = await asyncio.get_event_loop().run_in_executor(
            None, chain.invoke, {"context": context}
        )
        return response

    async def chat_with_medical_records(self, query: str, patient_id: int) -> str:
        """Answer a clinical query using patient-scoped RAG."""
        if not self.is_configured:
            return _MOCK_CHAT

        import asyncio

        retriever = self.vector_store.as_retriever(
            search_type="similarity",
            search_kwargs={"k": 5, "filter": {"patient_id": patient_id}},
        )

        def _format_docs(docs: List[Document]) -> str:
            return "\n\n".join(d.page_content for d in docs)

        # LCEL RAG chain
        chain = (
            {"context": retriever | _format_docs, "question": RunnablePassthrough()}
            | RAG_PROMPT
            | self.llm
            | StrOutputParser()
        )

        response = await asyncio.get_event_loop().run_in_executor(
            None, chain.invoke, query
        )
        return response

    async def validate_medical_document(self, text: str) -> bool:
        """Use LLM to verify the document is a genuine medical record.

        Falls back to keyword heuristic when not configured.
        """
        if not self.is_configured:
            # Keyword-based heuristic fallback
            MEDICAL_KEYWORDS = {
                "patient", "diagnosis", "treatment", "medication", "prescription",
                "symptoms", "blood", "pressure", "heart", "lung", "liver", "kidney",
                "dose", "mg", "ml", "laboratory", "lab", "test", "result", "report",
                "clinical", "physician", "doctor", "hospital", "clinic", "surgery",
                "procedure", "therapy", "chronic", "acute", "pain", "fever",
                "infection", "discharge", "radiology", "x-ray", "mri", "ct", "scan",
                "biopsy", "pathology", "glucose", "cholesterol", "hemoglobin",
                "platelet", "icd", "cpt", "prognosis", "follow-up", "referral",
                "vital", "pulse", "temperature", "weight", "height", "allergy",
            }
            text_lower = text.lower()
            matched = sum(1 for kw in MEDICAL_KEYWORDS if kw in text_lower)
            return matched >= 3

        import asyncio
        sample = text[:1000]
        chain = MEDICAL_VALIDATION_PROMPT | self.llm | StrOutputParser()
        result = await asyncio.get_event_loop().run_in_executor(
            None, chain.invoke, {"text_sample": sample}
        )
        return "VALID_MEDICAL_DOCUMENT" in result.upper()

    async def analyze_uploaded_document(self, text: str) -> str:
        """Generate structured clinical insights from a specific uploaded document."""
        if not self.is_configured:
            return _MOCK_DOCUMENT_INSIGHTS

        import asyncio
        # Use up to 6000 chars to stay well within context limits
        truncated = text[:6000]
        chain = DOCUMENT_INSIGHTS_PROMPT | self.llm | StrOutputParser()
        response = await asyncio.get_event_loop().run_in_executor(
            None, chain.invoke, {"document_text": truncated}
        )
        return response

    async def assess_patient_risk(self, patient_id: int) -> Dict[str, Any]:
        """Generate a risk score and key risk factors for a patient."""
        if not self.is_configured:
            return _MOCK_RISK

        import asyncio

        results = await asyncio.get_event_loop().run_in_executor(
            None,
            lambda: self.vector_store.similarity_search(
                "patient risk factors diagnoses medications",
                k=8,
                filter={"patient_id": patient_id},
            ),
        )

        if not results:
            return {"risk_level": "low", "risk_score": 0.1, "factors": []}

        context = "\n\n".join(d.page_content for d in results)
        chain = RISK_PROMPT | self.llm | StrOutputParser()
        raw = await asyncio.get_event_loop().run_in_executor(
            None, chain.invoke, {"context": context}
        )

        # Parse the structured response
        return _parse_risk_response(raw)


def _parse_risk_response(raw: str) -> Dict[str, Any]:
    """Extract structured fields from the LLM risk assessment output."""
    result: Dict[str, Any] = {"risk_level": "low", "risk_score": 0.1, "factors": [], "raw": raw}
    for line in raw.splitlines():
        line = line.strip()
        if line.startswith("RISK_LEVEL:"):
            result["risk_level"] = line.split(":", 1)[1].strip().lower()
        elif line.startswith("RISK_SCORE:"):
            try:
                result["risk_score"] = float(line.split(":", 1)[1].strip())
            except ValueError:
                pass
        elif line.startswith("- ") and "factors" not in result.get("_section", ""):
            result["factors"].append(line[2:])
    return result


# Module-level singleton
rag_pipeline = MedInsightRAGPipeline()
