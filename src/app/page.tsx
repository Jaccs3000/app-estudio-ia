"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Bar, BarChart, CartesianGrid, Cell, LabelList, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowLeft, ArrowRight, BookOpen, Check, CheckCircle2, File as FileIcon, FileSearch, FileText, Home as HomeIcon, Loader2, Moon, Settings, Sparkles, Sun, Trash2, Upload, UserRound, XCircle } from "lucide-react";
import { useTheme } from "next-themes";
import { gradeColor, initials, normalizeAnswer } from "@/lib/utils";

type User = { id: string; name: string; role: "admin" | "standard"; avatarPath?: string | null };
type Question = {
  id: string;
  topic: string;
  sourceType: "topic" | "document";
  documentName?: string | null;
  pageNumber?: number | null;
  type: "single" | "multi" | "boolean" | "fill" | "text";
  difficulty: "facil" | "media" | "dificil";
  contentJson: string;
  optionsJson?: string | null;
  correctAnswersJson: string;
  explanation: string;
  citationJson?: string | null;
};
type Evaluation = { id: string; topic: string; grade: number; createdAt: string; user?: User; totalQuestions: number; questionSet?: { aiModel?: string | null } | null };
type DocumentRow = { id: string; originalName: string; topic: string; description?: string | null; pageCount?: number | null; extension?: string | null; textLength?: number | null };
type DocumentSelection = { mode: "all" | "pages" | "local-topic" | "ai-topic"; pageRange: string; topic: string };
type CitationDetails = { documentName: string; text: string };
type DifficultyChoice = "facil" | "media" | "dificil" | "aleatoria";
type QuestionSetRow = {
  id: string;
  topic: string;
  sourceType: string;
  user?: User;
  aiModel?: string | null;
  description?: string | null;
  documentSelection?: any;
  createdAt: string;
  totalQuestions: number;
  totalEvaluations: number;
  difficultyCounts: Record<"facil" | "media" | "dificil", number>;
};
type AiModelOption = { id: string; label: string; tone: string };

export default function Home() {
  const [users, setUsers] = useState<User[]>([]);
  const [user, setUser] = useState<User | null>(null);
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [adminSettingsDraft, setAdminSettingsDraft] = useState<Record<string, string>>({});
  const [typeSettings, setTypeSettings] = useState<Array<{ type: string; enabled: boolean }>>([]);
  const [aiModelOptions, setAiModelOptions] = useState<AiModelOption[]>([]);
  const [selectedModel, setSelectedModel] = useState("");
  const [sourceType, setSourceType] = useState<"topic" | "document">("topic");
  const [topic, setTopic] = useState("");
  const [difficulty, setDifficulty] = useState<DifficultyChoice>("media");
  const [documents, setDocuments] = useState<DocumentRow[]>([]);
  const [selectedDocs, setSelectedDocs] = useState<string[]>([]);
  const [documentSelections, setDocumentSelections] = useState<Record<string, DocumentSelection>>({});
  const [documentTopicSuggestions, setDocumentTopicSuggestions] = useState<Record<string, string[]>>({});
  const [documentTopicLoading, setDocumentTopicLoading] = useState<Record<string, boolean>>({});
  const [description, setDescription] = useState("");
  const [availableQuestions, setAvailableQuestions] = useState<Question[]>([]);
  const [questionSets, setQuestionSets] = useState<QuestionSetRow[]>([]);
  const [createdSummary, setCreatedSummary] = useState<Record<"facil" | "media" | "dificil", number> | null>(null);
  const [activeQuestionSetId, setActiveQuestionSetId] = useState<string | null>(null);
  const [legacyReevaluateQuestions, setLegacyReevaluateQuestions] = useState<Question[] | null>(null);
  const [questionCount, setQuestionCount] = useState(0);
  const [quiz, setQuiz] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<any[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selected, setSelected] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<any | null>(null);
  const [evaluations, setEvaluations] = useState<Evaluation[]>([]);
  const [chartEvaluations, setChartEvaluations] = useState<Evaluation[]>([]);
  const [evaluationTotal, setEvaluationTotal] = useState(0);
  const [historyPage, setHistoryPage] = useState(0);
  const [result, setResult] = useState<any | null>(null);
  const [resultAnswers, setResultAnswers] = useState<any[]>([]);
  const [retryQuestions, setRetryQuestions] = useState<Question[]>([]);
  const [quizIsRetry, setQuizIsRetry] = useState(false);
  const [reportIndex, setReportIndex] = useState(0);
  const [reportFilter, setReportFilter] = useState<"all" | "correct" | "partial" | "failed">("all");
  const [loading, setLoading] = useState("");
  const [actionLoading, setActionLoading] = useState("");
  const [savingEvaluation, setSavingEvaluation] = useState(false);
  const [progress, setProgress] = useState({ value: 0, label: "" });
  const [adminPassword, setAdminPassword] = useState("");
  const [pendingAdmin, setPendingAdmin] = useState<User | null>(null);
  const [notice, setNotice] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);
  const [reevaluateOpen, setReevaluateOpen] = useState(false);
  const [sourceModal, setSourceModal] = useState<CitationDetails | null>(null);
  const [profileTarget, setProfileTarget] = useState<User | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileName, setProfileName] = useState("");
  const [profileAvatar, setProfileAvatar] = useState<File | null>(null);
  const [profileAvatarPreview, setProfileAvatarPreview] = useState("");
  const [profileAdminPassword, setProfileAdminPassword] = useState("");
  const [profileAdminVerified, setProfileAdminVerified] = useState(false);
  const [profileAdminPasswordError, setProfileAdminPasswordError] = useState("");
  const [viewportHeight, setViewportHeight] = useState(900);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [assistantStep, setAssistantStep] = useState<"source" | "content" | "summary">("source");
  const [summaryFromSavedQuestionSet, setSummaryFromSavedQuestionSet] = useState(false);
  const [adminQuestionSetView, setAdminQuestionSetView] = useState<QuestionSetRow | null>(null);
  const [questionSetSearch, setQuestionSetSearch] = useState("");
  const [questionSetSourceFilter, setQuestionSetSourceFilter] = useState<"all" | "topic" | "document">("all");
  const { theme, setTheme } = useTheme();

  useEffect(() => {
    void loadBootstrap();
  }, []);

  useEffect(() => {
    if (user) {
      void loadEvaluations();
      void loadChartEvaluations();
      void loadQuestionSets();
    }
  }, [user]);

  useEffect(() => {
    const updateViewportHeight = () => setViewportHeight(window.innerHeight);
    updateViewportHeight();
    window.addEventListener("resize", updateViewportHeight);
    return () => window.removeEventListener("resize", updateViewportHeight);
  }, []);

  useEffect(() => {
    if (!profileAvatar) {
      setProfileAvatarPreview("");
      return;
    }
    const url = URL.createObjectURL(profileAvatar);
    setProfileAvatarPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [profileAvatar]);

  const current = quiz[currentIndex];
  const parsedCurrent = current ? parseQuestion(current) : null;
  const documentTopic = documents.filter((doc) => selectedDocs.includes(doc.id)).map((doc) => doc.topic || doc.originalName.replace(/\.[^.]+$/, "")).join(" + ");
  const activeTopic = sourceType === "topic" ? topic.trim() : documentTopic;
  const availableByDifficulty = useMemo(() => countDifficulties(availableQuestions), [availableQuestions]);
  const summaryByDifficulty = createdSummary ?? availableByDifficulty;
  const summaryTotal = summaryByDifficulty.facil + summaryByDifficulty.media + summaryByDifficulty.dificil;
  const maxQuestionsPerAttempt = Number(settings.cant_max_preguntas_cuestionario ?? 20);
  const maxDocumentPages = Number(settings.cant_hojas_preguntas_doc ?? 10);
  const aiDocumentTopicsEnabled = settings.habilitar_extraccion_temas_documento_ia === "true";
  const selectedDocumentRows = documents.filter((doc) => selectedDocs.includes(doc.id));
  const documentSelectionProblems = validateDocumentSelections(selectedDocumentRows, documentSelections, maxDocumentPages);
  const selectedDifficultyAvailable = Math.min(maxQuestionsPerAttempt, difficulty === "aleatoria" ? summaryTotal || availableQuestions.length : summaryByDifficulty[difficulty]);
  const reportAnswers = filteredReportAnswers(resultAnswers, reportFilter);
  const compactVertical = viewportHeight < 760;
  const veryCompactVertical = viewportHeight < 640;
  const reportPageSize = compactVertical ? 1 : 4;
  const historyPageSize = Number(settings.history_page_size ?? 10);
  const filteredQuestionSets = questionSets.filter((set) => {
    const matchesSource = questionSetSourceFilter === "all" || set.sourceType === questionSetSourceFilter;
    const matchesSearch = !questionSetSearch.trim() || set.topic.toLowerCase().includes(questionSetSearch.toLowerCase());
    return matchesSource && matchesSearch;
  });
  const chartHeightClass = veryCompactVertical ? "h-60 min-h-60" : compactVertical ? "h-72 min-h-72" : "h-[420px] min-h-[420px]";
  const documentSelectionsReady = sourceType !== "document" || documentSelectionProblems.length === 0;
  const canGenerate = user && activeTopic && difficulty && documentSelectionsReady && (sourceType === "topic" || selectedDocs.length > 0);

  useEffect(() => {
    setQuestionCount((currentCount) => {
      if (!selectedDifficultyAvailable) return 0;
      return clampQuestionCount(currentCount || selectedDifficultyAvailable, selectedDifficultyAvailable);
    });
  }, [selectedDifficultyAvailable]);

  useEffect(() => {
    setDocumentSelections((prev) => {
      const next = { ...prev };
      for (const doc of selectedDocumentRows) {
        next[doc.id] = next[doc.id] ?? defaultDocumentSelection(doc, maxDocumentPages);
      }
      for (const id of Object.keys(next)) {
        if (!selectedDocs.includes(id)) delete next[id];
      }
      return next;
    });
  }, [selectedDocs, documents, maxDocumentPages]);

  async function loadBootstrap() {
    try {
      const res = await fetch("/api/bootstrap");
      const data = await readJson(res);
      setUsers(data.users ?? []);
      setSettings(data.settings ?? {});
      setAdminSettingsDraft(data.settings ?? {});
      setTypeSettings(data.typeSettings ?? []);
      setAiModelOptions(data.aiModelOptions ?? []);
      setSelectedModel(data.settings?.openai_model ?? data.aiModelOptions?.[0]?.id ?? "");
    } catch (error) {
      console.error("loadBootstrap", error);
    }
  }

  async function loadDocuments() {
    if (!user) return;
    try {
      const res = await fetch(`/api/documents?userId=${user.id}`);
      const data = await readJson(res);
      setDocuments(data.documents ?? []);
    } catch (error) {
      console.error("loadDocuments", error);
      setDocuments([]);
    }
  }

  async function loadEvaluations(page = historyPage) {
    if (!user) return;
    try {
      const res = await fetch(`/api/evaluations?userId=${user.id}&take=${historyPageSize}&skip=${page * historyPageSize}`);
      const data = await readJson(res);
      setEvaluations(data.evaluations ?? []);
      setEvaluationTotal(data.total ?? data.evaluations?.length ?? 0);
      setHistoryPage(page);
    } catch (error) {
      console.error("loadEvaluations", error);
      setEvaluations([]);
      setEvaluationTotal(0);
    }
  }

  async function loadChartEvaluations() {
    if (!user) return;
    try {
      const res = await fetch(`/api/evaluations?userId=${user.id}&take=40&skip=0`);
      const data = await readJson(res);
      setChartEvaluations(data.evaluations ?? []);
    } catch (error) {
      console.error("loadChartEvaluations", error);
      setChartEvaluations([]);
    }
  }

  async function loadQuestionSets() {
    if (!user) return;
    try {
      const res = await fetch(`/api/question-sets?userId=${user.id}&take=20`);
      const data = await readJson(res);
      setQuestionSets(data.questionSets ?? []);
    } catch (error) {
      console.error("loadQuestionSets", error);
      setQuestionSets([]);
    }
  }

  async function uploadDocument(file: File, showLoader = true) {
    if (!user) return;
    if (showLoader) setLoading("Cargando documento");
    const form = new FormData();
    form.set("userId", user.id);
    form.set("topic", file.name.replace(/\.[^.]+$/, ""));
    form.set("file", file);
    try {
      const res = await fetch("/api/documents", { method: "POST", body: form });
      const data = await readJson(res);
      if (!res.ok) return showNotice("error", data.error);
      setDocuments((prev) => [data.document, ...prev]);
      setSelectedDocs((prev) => [...prev, data.document.id]);
    } catch (error) {
      showNotice("error", error instanceof Error ? error.message : "Error cargando documento.");
    } finally {
      if (showLoader) setLoading("");
    }
  }

  async function uploadDocuments(files: FileList | null) {
    if (!files?.length) return;
    const selectedFiles = Array.from(files);
    setLoading(selectedFiles.length === 1 ? "Cargando documento" : `Cargando ${selectedFiles.length} documentos`);
    try {
      for (const file of selectedFiles) {
        setProgress({ value: Math.round((selectedFiles.indexOf(file) / selectedFiles.length) * 100), label: file.name });
        await uploadDocument(file, false);
      }
      setProgress({ value: 100, label: "Documentos cargados" });
    } finally {
      setLoading("");
    }
  }

  async function generate() {
    if (!canGenerate) return;
    setLoading("Generando cuestionario");
    setProgress({ value: 8, label: "Preparando el cuestionario" });
    const generationSteps = [
      { value: 18, label: sourceType === "document" ? "Leyendo el contenido seleccionado" : "Analizando el tema seleccionado" },
      { value: 34, label: "Generando preguntas" },
      { value: 52, label: "Verificando preguntas y respuestas" },
      { value: 68, label: "Organizando niveles de dificultad" },
      { value: 80, label: "Preparando explicaciones" }
    ];
    let stepIndex = 0;
    let progressTimer: number | undefined;
    setAvailableQuestions([]);
    setActiveQuestionSetId(null);
    setLegacyReevaluateQuestions(null);
    setQuiz([]);
    setResult(null);
    setResultAnswers([]);
    setCreatedSummary(null);
    setSummaryFromSavedQuestionSet(false);
    try {
      setProgress(generationSteps[stepIndex]);
      progressTimer = window.setInterval(() => {
        stepIndex = Math.min(stepIndex + 1, generationSteps.length - 1);
        setProgress(generationSteps[stepIndex]);
      }, 2600);
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: user!.id,
          topic: activeTopic,
          sourceType,
          difficulty,
          documentIds: selectedDocs,
          documentSelections: buildDocumentSelectionPayload(selectedDocumentRows, documentSelections, maxDocumentPages)
        })
      });
      if (progressTimer) window.clearInterval(progressTimer);
      setProgress({ value: 86, label: "Guardando en base de datos" });
      const data = await readJson(res);
      if (!res.ok) {
        return showNotice("error", data.error);
      }
      if (data.topic) setTopic(data.topic);
      setDescription(data.description);
      setActiveQuestionSetId(data.questionSetId ?? null);
      setProgress({ value: 94, label: "Preparando la evaluacion" });
      const loaded = await refreshQuestions("aleatoria", data.questionSetId ?? null, data.topic ?? activeTopic, sourceType);
      setCreatedSummary(countDifficulties(loaded));
      setDifficulty("aleatoria");
      setAssistantStep("summary");
      await loadQuestionSets();
      setProgress({ value: 100, label: "Cuestionario listo" });
    } catch (error) {
      showNotice("error", error instanceof Error ? error.message : "Error generando preguntas.");
    } finally {
      if (progressTimer) window.clearInterval(progressTimer);
      window.setTimeout(() => {
        setLoading("");
        setProgress({ value: 0, label: "" });
      }, 450);
    }
  }

  async function refreshQuestions(nextDifficulty: DifficultyChoice = difficulty, questionSetId = activeQuestionSetId, topicOverride = activeTopic, sourceOverride = sourceType) {
    if (!user || !topicOverride) return [];
    if (legacyReevaluateQuestions) {
      const legacyQuestions = nextDifficulty === "aleatoria" ? legacyReevaluateQuestions : legacyReevaluateQuestions.filter((question) => question.difficulty === nextDifficulty);
      setAvailableQuestions(legacyQuestions);
      setQuestionCount(legacyQuestions.length);
      return legacyQuestions;
    }
    try {
      const params = new URLSearchParams({
        userId: user.id,
        topic: topicOverride,
        difficulty: nextDifficulty,
        sourceType: sourceOverride
      });
      if (questionSetId) params.set("questionSetId", questionSetId);
      const res = await fetch(`/api/questions?${params.toString()}`);
      const data = await readJson(res);
      setAvailableQuestions(data.questions);
      setQuestionCount(data.suggestedMax);
      return data.questions ?? [];
    } catch (error) {
      showNotice("error", error instanceof Error ? error.message : "Error consultando preguntas.");
      setAvailableQuestions([]);
      setQuestionCount(0);
      return [];
    }
  }

  function showNotice(type: "success" | "error" | "info", text: string) {
    setNotice({ type, text });
    window.setTimeout(() => setNotice(null), 3600);
  }

  function goHome() {
    setAssistantOpen(false);
    setAssistantStep("source");
    setSummaryFromSavedQuestionSet(false);
    setAdminQuestionSetView(null);
    setQuiz([]);
    setCurrentIndex(0);
    setAnswers([]);
    setSelected([]);
    setFeedback(null);
    setResult(null);
    setResultAnswers([]);
    setRetryQuestions([]);
    setQuizIsRetry(false);
    setActiveQuestionSetId(null);
    setLegacyReevaluateQuestions(null);
    setReportIndex(0);
    setReportFilter("all");
  }

  function goBack() {
    if (result) {
      goHome();
      return;
    }
    if (quiz.length) {
      setQuiz([]);
      setCurrentIndex(0);
      setAnswers([]);
      setSelected([]);
      setFeedback(null);
      setQuizIsRetry(false);
      setReportIndex(0);
      if (user?.role !== "admin" && availableQuestions.length > 0) {
        setAssistantOpen(true);
        setAssistantStep("summary");
      } else {
        goHome();
      }
      return;
    }
    if (adminQuestionSetView) {
      setAdminQuestionSetView(null);
      setAvailableQuestions([]);
      setActiveQuestionSetId(null);
      return;
    }
    if (assistantOpen) {
      if (assistantStep === "summary") {
        if (summaryFromSavedQuestionSet) {
          goHome();
          return;
        }
        setAssistantStep("content");
        return;
      }
      if (assistantStep === "content") {
        setAssistantStep("source");
        return;
      }
      setAssistantOpen(false);
      setAssistantStep("source");
    }
  }

  function changeSource(next: "topic" | "document") {
    setSourceType(next);
    setAvailableQuestions([]);
    setQuiz([]);
    setActiveQuestionSetId(null);
    setLegacyReevaluateQuestions(null);
    setSummaryFromSavedQuestionSet(false);
    setDocumentSelections({});
    setDocumentTopicSuggestions({});
    setResult(null);
    setResultAnswers([]);
    setDescription("");
    if (next === "topic") {
      setDocuments([]);
      setSelectedDocs([]);
    } else {
      setTopic("");
      setDocuments([]);
      setSelectedDocs([]);
    }
  }

  async function removeDocument(id: string) {
    setDocuments((prev) => prev.filter((doc) => doc.id !== id));
    setSelectedDocs((prev) => prev.filter((docId) => docId !== id));
    setDocumentSelections((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setDocumentTopicSuggestions((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    await fetch(`/api/documents?id=${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => undefined);
  }

  async function extractTopicsForDocument(documentId: string) {
    if (!user) return;
    setDocumentTopicLoading((prev) => ({ ...prev, [documentId]: true }));
    try {
      const res = await fetch("/api/documents/topics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id, documentId })
      });
      const data = await readJson(res);
      if (!res.ok) return showNotice("error", data.error ?? "No se pudieron extraer temas.");
      setDocumentTopicSuggestions((prev) => ({ ...prev, [documentId]: data.topics ?? [] }));
      if (!data.topics?.length) showNotice("info", "No se encontraron temas claros en el documento.");
    } catch (error) {
      showNotice("error", error instanceof Error ? error.message : "No se pudieron extraer temas.");
    } finally {
      setDocumentTopicLoading((prev) => ({ ...prev, [documentId]: false }));
    }
  }

  function openProfilePanel(profile = user) {
    if (!profile) return;
    setProfileTarget(profile);
    setProfileName(profile.name);
    setProfileAvatar(null);
    setProfileAdminPassword("");
    setProfileAdminVerified(profile.role !== "admin");
    setProfileAdminPasswordError("");
    setProfileOpen(true);
  }

  function changeProfile() {
    setProfileOpen(false);
    setProfileTarget(null);
    setUser(null);
    setAdminQuestionSetView(null);
    setPendingAdmin(null);
    setAdminPassword("");
    setDocuments([]);
    setSelectedDocs([]);
    setTopic("");
    setQuiz([]);
    setResult(null);
    setResultAnswers([]);
  }

  async function saveProfile() {
    if (!profileTarget) return;
    if (profileTarget.role === "admin" && !profileAdminVerified) {
      showNotice("error", "Valida la contraseña de administrador antes de modificar este perfil.");
      return;
    }
    setActionLoading("Guardando perfil");
    const form = new FormData();
    form.set("name", profileName);
    if (profileTarget.role === "admin") form.set("adminPassword", profileAdminPassword);
    if (profileAvatar) form.set("avatar", profileAvatar);
    try {
      const res = await fetch(`/api/users/${profileTarget.id}`, { method: "PATCH", body: form });
      const data = await readJson(res);
      if (!res.ok || !data.user) return showNotice("error", data.error ?? "No se pudo guardar el perfil.");
      if (user?.id === data.user.id) setUser(data.user);
      setUsers((prev) => prev.map((item) => item.id === data.user.id ? data.user : item));
      setProfileOpen(false);
      setProfileTarget(null);
      setProfileAdminVerified(false);
      showNotice("success", "Perfil actualizado.");
    } finally {
      setActionLoading("");
    }
  }

  async function verifyProfileAdminPassword() {
    if (!profileAdminPassword.trim()) {
      setProfileAdminPasswordError("Escribe la contraseña de administrador.");
      return;
    }
    setProfileAdminPasswordError("");
    setActionLoading("Validando contraseña");
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: profileAdminPassword })
      });
      const data = await readJson(res);
      if (!res.ok) {
        setProfileAdminPasswordError(data.error ?? "Contraseña de administrador inválida.");
        setProfileAdminPassword("");
        return;
      }
      setProfileAdminVerified(true);
      showNotice("success", "Contraseña validada.");
    } finally {
      setActionLoading("");
    }
  }

  async function chooseProfile(profile: User) {
    setAdminQuestionSetView(null);
    setAssistantOpen(false);
    setAssistantStep("source");
    if (profile.role !== "admin") {
      setUser(profile);
      return;
    }
    setPendingAdmin(profile);
    setAdminPassword("");
  }

  async function confirmAdminLogin() {
    if (!pendingAdmin) return;
    const res = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: adminPassword })
    });
    const data = await readJson(res);
    if (!res.ok) return showNotice("error", data.error);
    setAdminQuestionSetView(null);
    setAssistantOpen(false);
    setAssistantStep("source");
    setUser(pendingAdmin);
    setPendingAdmin(null);
    setAdminPassword("");
  }

  async function startQuiz(source = availableQuestions, isRetry = false) {
    const amount = Math.min(questionCount || source.length, source.length);
    setQuiz(pickQuestions(source, difficulty, amount));
    setQuizIsRetry(isRetry);
    setCurrentIndex(0);
    setAnswers([]);
    setSelected([]);
    setFeedback(null);
    setResult(null);
    setResultAnswers([]);
    setReportIndex(0);
    setReportFilter("all");
  }

  async function openSavedQuestionSet(set: QuestionSetRow) {
    setActiveQuestionSetId(set.id);
    setLegacyReevaluateQuestions(null);
    setSourceType(set.sourceType as "topic" | "document");
    setTopic(set.topic);
    setDescription(set.description ?? "");
    setCreatedSummary(set.difficultyCounts);
    setSummaryFromSavedQuestionSet(user?.role !== "admin");
    setDifficulty("aleatoria");
    if (user?.role === "admin") {
      setAdminQuestionSetView(set);
      setAssistantOpen(false);
      const params = new URLSearchParams({
        userId: user.id,
        topic: set.topic,
        difficulty: "aleatoria",
        sourceType: set.sourceType,
        questionSetId: set.id,
        all: "true"
      });
      const res = await fetch(`/api/questions?${params.toString()}`);
      const data = await readJson(res);
      if (!res.ok) return showNotice("error", data.error ?? "No se pudo consultar el cuestionario.");
      setAvailableQuestions(data.questions ?? []);
      setQuestionCount(0);
      return;
    }
    setAdminQuestionSetView(null);
    setAssistantOpen(true);
    setAssistantStep("summary");
    await refreshQuestions("aleatoria", set.id, set.topic, set.sourceType as "topic" | "document");
  }

  function validateAnswer(overrideSelected?: string[]) {
    if (!current || !parsedCurrent) return;
    const effectiveSelected = overrideSelected ?? selected;
    const score = scoreQuestion(parsedCurrent, effectiveSelected);
    const answer = {
      questionId: current.id,
      userAnswer: effectiveSelected,
      correctAnswer: parsedCurrent.correctAnswers,
      score,
      explanation: current.explanation,
      question: current
    };
    setFeedback(answer);
    setAnswers((prev) => [...prev, answer]);
  }

  async function nextQuestion() {
    if (currentIndex + 1 < quiz.length) {
      setSelected([]);
      setFeedback(null);
      setCurrentIndex(currentIndex + 1);
      return;
    }
    const lastFeedback = feedback;
    const currentQuiz = quiz;
    const finalAnswers = lastFeedback && !answers.some((a) => a.questionId === lastFeedback.questionId) ? [...answers, lastFeedback] : answers;
    setSavingEvaluation(true);
    setQuiz([]);
    setCurrentIndex(0);
    setSelected([]);
    setFeedback(null);
    try {
      const res = await fetch("/api/evaluations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user!.id, questionSetId: activeQuestionSetId, topic: activeTopic, sourceType, difficulty, answers: finalAnswers, isRetry: quizIsRetry })
      });
      const data = await readJson(res);
      if (!res.ok || !data.evaluation) {
        throw new Error(data.error ?? "No se pudo guardar la evaluacion.");
      }
      setQuiz([]);
      setCurrentIndex(0);
      setResult(data.evaluation);
      setResultAnswers(finalAnswers);
      setQuizIsRetry(false);
      setReportIndex(0);
      setRetryQuestions(finalAnswers.filter((a) => a.score < 0.999).map((a) => a.question));
      await loadEvaluations();
      await loadChartEvaluations();
    } catch (error) {
      showNotice("error", error instanceof Error ? error.message : "Error guardando la evaluacion.");
      setQuiz(currentQuiz);
      setCurrentIndex(currentQuiz.length - 1);
      setFeedback(lastFeedback);
    } finally {
      setSavingEvaluation(false);
    }
  }

  async function loadEvaluationReport(id: string) {
    setActionLoading("Cargando reporte del cuestionario");
    try {
      const res = await fetch(`/api/evaluations/${id}`);
      const data = await readJson(res);
      if (!data.evaluation) return;
      setQuiz([]);
      setQuizIsRetry(false);
      setFeedback(null);
      setSelected([]);
      setResult(data.evaluation);
      setReportIndex(0);
      setReportFilter("all");
      setTopic(data.evaluation.topic);
      setDifficulty(data.evaluation.difficulty);
      setSourceType(data.evaluation.sourceType);
      setActiveQuestionSetId(data.evaluation.questionSetId ?? null);
      setLegacyReevaluateQuestions(null);
      const loadedAnswers = data.evaluation.answers.map((answer: any) => ({
        questionId: answer.questionId,
        userAnswer: JSON.parse(answer.userAnswerJson),
        correctAnswer: JSON.parse(answer.correctAnswerJson),
        score: answer.score,
        explanation: answer.explanation,
        question: answer.question
      }));
      setResultAnswers(loadedAnswers);
      setRetryQuestions(loadedAnswers.filter((answer: any) => answer.score < 0.999).map((answer: any) => answer.question).filter(Boolean));
    } catch (error) {
      showNotice("error", error instanceof Error ? error.message : "Error cargando reporte.");
    } finally {
      setActionLoading("");
    }
  }

  async function reevaluateTopic() {
    setActionLoading("Buscando preguntas guardadas");
    setQuiz([]);
    setAnswers([]);
    setCurrentIndex(0);
    setSelected([]);
    setFeedback(null);
    setResult(null);
    setResultAnswers([]);
    setReportIndex(0);
    setReportFilter("all");
    setReevaluateOpen(true);
    const legacyQuestions = activeQuestionSetId ? null : resultAnswers.map((answer) => answer.question).filter(Boolean);
    setLegacyReevaluateQuestions(legacyQuestions);
    if (legacyQuestions) {
      const legacyAvailable = legacyQuestions.filter((question) => question.difficulty === difficulty);
      setAvailableQuestions(legacyAvailable);
      setQuestionCount(legacyAvailable.length);
      setActionLoading("");
      return;
    }
    await refreshQuestions();
    setActionLoading("");
  }

  async function saveTypeSettings() {
    setActionLoading("Guardando configuracion");
    try {
      const res = await fetch("/api/admin/question-types", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ types: typeSettings })
      });
      const data = await readJson(res);
      if (!res.ok) return showNotice("error", data.error);
      setTypeSettings(data.types);
      showNotice("success", "Tipos de preguntas actualizados.");
    } finally {
      setActionLoading("");
    }
  }

  async function saveAdminSettings() {
    setActionLoading("Guardando modelo de IA");
    try {
      const res = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ openaiModel: selectedModel, ...adminSettingsDraft })
      });
      const data = await readJson(res);
      if (!res.ok) return showNotice("error", data.error);
      setSettings((prev) => ({ ...prev, ...data.settings }));
      setAdminSettingsDraft((prev) => ({ ...prev, ...data.settings }));
      showNotice("success", "Modelo de IA actualizado.");
    } finally {
      setActionLoading("");
    }
  }

  async function saveAdminConfiguration() {
    setActionLoading("Guardando configuracion administrativa");
    try {
      const settingsRes = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ openaiModel: selectedModel, ...adminSettingsDraft })
      });
      const settingsData = await readJson(settingsRes);
      if (!settingsRes.ok) return showNotice("error", settingsData.error);

      const typesRes = await fetch("/api/admin/question-types", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ types: typeSettings })
      });
      const typesData = await readJson(typesRes);
      if (!typesRes.ok) return showNotice("error", typesData.error);

      setSettings((prev) => ({ ...prev, ...settingsData.settings }));
      setAdminSettingsDraft((prev) => ({ ...prev, ...settingsData.settings }));
      setTypeSettings(typesData.types);
      showNotice("success", "Configuracion administrativa guardada.");
    } finally {
      setActionLoading("");
    }
  }

  async function refreshAIModels() {
    setActionLoading("Validando modelos disponibles");
    try {
      const res = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshModels: true })
      });
      const data = await readJson(res);
      if (!res.ok || data.error) return showNotice("error", data.error ?? "No se pudieron validar modelos.");
      setAiModelOptions(data.models ?? []);
      showNotice("success", data.refreshed ? "Modelos actualizados." : "Lista de modelos vigente.");
    } finally {
      setActionLoading("");
    }
  }

  if (!user) {
    return (
      <main className="flex min-h-screen items-center justify-center p-6">
        <section className="panel w-full max-w-5xl rounded-2xl p-8">
          <div className="mb-8 flex items-center justify-between">
            <div>
              <h1 className="text-4xl font-bold">Cuestionario</h1>
              <p className="mt-2 text-zinc-400">Elige un perfil para comenzar a estudiar.</p>
            </div>
            <BookOpen className="text-teal-300" size={42} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {users.map((profile) => (
              <motion.div whileHover={{ y: -3 }} key={profile.id} className="card group p-4 text-left transition hover:border-teal-400/50 hover:bg-teal-400/10 sm:p-5">
                <button onClick={() => void chooseProfile(profile)} className="grid w-full grid-cols-[96px_minmax(0,1fr)] items-center gap-4 text-left sm:grid-cols-[112px_minmax(0,1fr)]">
                  <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-teal-300 to-sky-400 text-3xl font-bold text-zinc-950 shadow-glow ring-2 ring-white/10 sm:h-28 sm:w-28">
                    {profile.avatarPath ? <img src={profile.avatarPath} alt={profile.name} className="h-full w-full object-cover" /> : initials(profile.name)}
                  </div>
                  <span className="min-w-0 self-stretch py-1">
                    <span className="block truncate text-2xl font-bold sm:text-3xl">{profile.name}</span>
                  </span>
                </button>
                <div className="mt-4 flex justify-end border-t border-white/10 pt-3">
                  <button onClick={() => openProfilePanel(profile)} className="rounded-xl border border-white/10 px-4 py-2 text-sm font-semibold text-zinc-300 transition hover:border-teal-300/50 hover:bg-teal-400/10">
                    Editar perfil
                  </button>
                </div>
              </motion.div>
            ))}
          </div>
          {profileOpen && profileTarget && (
            <ProfileModal
              user={profileTarget}
              profileName={profileName}
              setProfileName={setProfileName}
              profileAvatar={profileAvatar}
              setProfileAvatar={setProfileAvatar}
              profileAvatarPreview={profileAvatarPreview}
              profileAdminPassword={profileAdminPassword}
              setProfileAdminPassword={setProfileAdminPassword}
              profileAdminVerified={profileAdminVerified}
              profileAdminPasswordError={profileAdminPasswordError}
              setProfileAdminPasswordError={setProfileAdminPasswordError}
              onVerifyAdminPassword={verifyProfileAdminPassword}
              onClose={() => { setProfileOpen(false); setProfileTarget(null); setProfileAdminVerified(false); setProfileAdminPasswordError(""); }}
              onSave={saveProfile}
            />
          )}
          {pendingAdmin && (
            <div className="mt-6 rounded-2xl border border-teal-400/30 bg-teal-400/10 p-4">
              <p className="mb-3 font-semibold">Contraseña de administrador</p>
              <div className="flex gap-2">
                <input value={adminPassword} onChange={(e) => setAdminPassword(e.target.value)} onKeyDown={(e) => e.key === "Enter" && void confirmAdminLogin()} className="flex-1 rounded-lg border border-white/10 bg-black/30 p-3" type="password" autoFocus />
                <button onClick={() => void confirmAdminLogin()} className="rounded-xl bg-teal-400 px-4 py-2 font-semibold text-zinc-950">Entrar</button>
                <button onClick={() => setPendingAdmin(null)} className="rounded-xl border border-white/10 px-4 py-2">Cancelar</button>
              </div>
            </div>
          )}
        </section>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-[1480px] flex-col p-3 lg:p-4">
      <header className="panel mb-3 flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-2xl px-5 py-3 ring-1 ring-white/5">
        <div>
          <button onClick={goHome} className="text-left text-2xl font-bold underline-offset-4 hover:text-teal-300 hover:underline">Cuestionario</button>
          <p className="text-sm text-zinc-400">Hola, {user.name}. Estudia con preguntas generadas y revisadas por IA.</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setTheme(theme === "dark" ? "light" : "dark")} className="rounded-lg border border-white/10 p-2 hover:bg-white/10">
            {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <button onClick={changeProfile} className="grid h-10 w-10 place-items-center overflow-hidden rounded-lg border border-white/10 p-0 text-sm font-semibold hover:bg-white/10" title="Cambiar perfil" aria-label="Cambiar perfil">
            {user.avatarPath ? <img src={user.avatarPath} alt={user.name} className="h-full w-full object-cover" /> : initials(user.name)}
          </button>
        </div>
      </header>

      {loading && <ProgressOverlay title={loading} progress={progress} />}
      {actionLoading && <ProgressOverlay title={actionLoading} progress={{ value: 55, label: "Procesando solicitud" }} />}
      {notice && <Toast type={notice.type} text={notice.text} />}
      {sourceModal && <SourceModal citation={sourceModal} onClose={() => setSourceModal(null)} />}
      {profileOpen && profileTarget && (
        <ProfileModal
          user={profileTarget}
          profileName={profileName}
          setProfileName={setProfileName}
          profileAvatar={profileAvatar}
          setProfileAvatar={setProfileAvatar}
          profileAvatarPreview={profileAvatarPreview}
          profileAdminPassword={profileAdminPassword}
          setProfileAdminPassword={setProfileAdminPassword}
          profileAdminVerified={profileAdminVerified}
          profileAdminPasswordError={profileAdminPasswordError}
          setProfileAdminPasswordError={setProfileAdminPasswordError}
          onVerifyAdminPassword={verifyProfileAdminPassword}
          onClose={() => { setProfileOpen(false); setProfileTarget(null); setProfileAdminVerified(false); setProfileAdminPasswordError(""); }}
          onSave={saveProfile}
        />
      )}
      {reevaluateOpen && (
        <ReevaluateModal
          difficulty={difficulty}
          setDifficulty={async (value) => {
            setDifficulty(value);
            setActionLoading("Consultando preguntas disponibles");
            await refreshQuestions(value);
            setActionLoading("");
          }}
          availableQuestions={availableQuestions}
          questionCount={questionCount}
          setQuestionCount={setQuestionCount}
          onClose={() => setReevaluateOpen(false)}
          onStart={() => {
            setReevaluateOpen(false);
            void startQuiz();
          }}
        />
      )}

      {!quiz.length && !result && (
        <DashboardExperience
          user={user}
          assistantOpen={assistantOpen}
          setAssistantOpen={setAssistantOpen}
          assistantStep={assistantStep}
          setAssistantStep={setAssistantStep}
          setSummaryFromSavedQuestionSet={setSummaryFromSavedQuestionSet}
          sourceType={sourceType}
          changeSource={changeSource}
          topic={topic}
          setTopic={setTopic}
          setAvailableQuestions={setAvailableQuestions}
          selectedDocs={selectedDocs}
          setSelectedDocs={setSelectedDocs}
          documents={documents}
          loadDocuments={loadDocuments}
          uploadDocuments={uploadDocuments}
          removeDocument={removeDocument}
          documentSelections={documentSelections}
          setDocumentSelections={setDocumentSelections}
          documentTopicSuggestions={documentTopicSuggestions}
          documentTopicLoading={documentTopicLoading}
          extractTopicsForDocument={extractTopicsForDocument}
          maxDocumentPages={maxDocumentPages}
          aiDocumentTopicsEnabled={aiDocumentTopicsEnabled}
          documentSelectionProblems={documentSelectionProblems}
          canGenerate={Boolean(canGenerate)}
          generate={generate}
          refreshQuestions={refreshQuestions}
          difficulty={difficulty}
          setDifficulty={setDifficulty}
          availableQuestions={availableQuestions}
          availableByDifficulty={availableByDifficulty}
          summaryByDifficulty={summaryByDifficulty}
          summaryTotal={summaryTotal}
          maxQuestionsPerAttempt={maxQuestionsPerAttempt}
          selectedDifficultyAvailable={selectedDifficultyAvailable}
          questionCount={questionCount}
          setQuestionCount={setQuestionCount}
          description={description}
          createdSummary={createdSummary}
          startQuiz={startQuiz}
          evaluations={evaluations}
          evaluationTotal={evaluationTotal}
          historyPage={historyPage}
          historyPageSize={historyPageSize}
          loadEvaluations={loadEvaluations}
          chartEvaluations={chartEvaluations}
          chartHeightClass={chartHeightClass}
          compactVertical={compactVertical}
          loadEvaluationReport={loadEvaluationReport}
          goBack={goBack}
          questionSets={questionSets}
          filteredQuestionSets={filteredQuestionSets}
          questionSetSearch={questionSetSearch}
          setQuestionSetSearch={setQuestionSetSearch}
          questionSetSourceFilter={questionSetSourceFilter}
          setQuestionSetSourceFilter={setQuestionSetSourceFilter}
          openSavedQuestionSet={openSavedQuestionSet}
          adminQuestionSetView={adminQuestionSetView}
          clearAdminQuestionSetView={() => {
            setAdminQuestionSetView(null);
            setAvailableQuestions([]);
            setActiveQuestionSetId(null);
          }}
        />
      )}

      {savingEvaluation && <ProgressOverlay title="Guardando evaluacion" progress={{ value: 82, label: "Preparando el reporte del cuestionario" }} />}

      {current && parsedCurrent && !result && !savingEvaluation && (
        <section className="panel min-h-0 flex-1 overflow-hidden rounded-2xl p-3 ring-1 ring-white/5 lg:p-4">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold">Pregunta {currentIndex + 1}/{quiz.length}</h2>
              <div className="mt-1 flex items-center gap-2">
                <BackButton onClick={goBack} />
                <button onClick={goHome} className="inline-grid h-11 w-11 place-items-center rounded-xl border border-teal-300/35 bg-teal-400/15 text-teal-100 shadow-[0_0_20px_rgba(45,212,191,0.16)] transition hover:-translate-y-0.5 hover:border-teal-300/70 hover:bg-teal-400/25" title="Inicio" aria-label="Inicio"><HomeIcon size={20} /></button>
              </div>
            </div>
            <span className="rounded-lg border border-white/10 px-3 py-1 text-xs">{questionTypeLabel(current.type)} - {current.difficulty}</span>
          </div>
          <p className="mb-4 max-w-4xl text-base leading-relaxed">{displayQuestionText(parsedCurrent.content.text)}</p>
          <AnswerOptions question={parsedCurrent} selected={selected} setSelected={setSelected} disabled={Boolean(feedback)} feedback={feedback} immediate={(current.type === "single" || current.type === "boolean") ? (value) => validateAnswer([value]) : undefined} />
          {!feedback && !["single", "boolean"].includes(current.type) && <button onClick={() => validateAnswer()} className="mt-4 rounded-xl bg-teal-400 px-5 py-3 font-semibold text-zinc-950">Validar respuesta</button>}
          {feedback && (
            <div className={`relative mt-3 overflow-hidden rounded-xl border p-3 ${feedbackTone(feedback.score)}`}>
              {feedback.score >= 0.999 && <Celebration />}
              <div className="mb-2 flex items-center gap-2 font-semibold">{feedback.score >= 0.999 ? <CheckCircle2 className="text-emerald-300" /> : <XCircle className={feedback.score > 0 ? "text-orange-300" : "text-rose-300"} />} {feedbackLabel(feedback.score)}</div>
              {feedback.score < 0.999 && <div className="mb-2 rounded-lg bg-black/20 p-3 text-sm"><p className="font-semibold">Respuesta correcta:</p><FormattedAnswer answer={parsedCurrent.correctAnswers} question={parsedCurrent} /></div>}
              <p className="max-w-4xl text-sm leading-relaxed">
                {learningText(current.explanation, parsedCurrent.correctAnswers)}
              </p>
              <div className="mt-3 flex items-center gap-2">
                <button disabled={savingEvaluation} onClick={nextQuestion} className="rounded-xl bg-teal-400 px-5 py-3 font-semibold text-zinc-950 shadow-[0_0_26px_rgba(45,212,191,0.32)] transition hover:bg-teal-300 disabled:opacity-40">{currentIndex + 1 === quiz.length ? "Finalizar" : "Siguiente"}</button>
                <CitationButton question={current} onOpen={setSourceModal} />
              </div>
            </div>
          )}
        </section>
      )}

      {result && (
        <section className="panel min-h-0 flex-1 overflow-hidden rounded-2xl p-3 ring-1 ring-white/5 lg:p-4">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className={`${compactVertical ? "text-xl" : "text-2xl"} font-bold`}>Reporte del cuestionario</h2>
              <p className="mt-1 text-sm text-zinc-400">{new Date(result.createdAt).toLocaleString()} - {result.topic}</p>
            </div>
            <div className={`${compactVertical ? "grid w-full grid-cols-5" : "flex items-center"} gap-2`}>
              <BackButton onClick={goBack} compact={compactVertical} />
              <button onClick={goHome} className={`inline-grid place-items-center rounded-xl border border-teal-300/35 bg-teal-400/15 text-teal-100 shadow-[0_0_20px_rgba(45,212,191,0.16)] transition hover:-translate-y-0.5 hover:border-teal-300/70 hover:bg-teal-400/25 ${compactVertical ? "h-11 w-11" : "h-12 w-12"}`} title="Inicio" aria-label="Inicio"><HomeIcon size={compactVertical ? 20 : 22} /></button>
              <button onClick={() => void reevaluateTopic()} className={`rounded-xl bg-teal-400 font-semibold text-zinc-950 ${compactVertical ? "px-2 py-2 text-xs" : "px-4 py-2 text-sm"}`}>{compactVertical ? "Evaluar" : "Volver a evaluar"}</button>
              {retryQuestions.length > 0 && <button onClick={() => startQuiz(retryQuestions, true)} className={`rounded-xl bg-orange-400 font-semibold text-zinc-950 shadow-[0_0_26px_rgba(251,146,60,0.3)] ${compactVertical ? "px-2 py-2 text-xs" : "px-4 py-2 text-sm"}`}>{compactVertical ? "Reintentar" : "Reintentar fallidas"}</button>}
              <div className={`rounded-xl border text-right ${compactVertical ? "px-2 py-1" : "px-4 py-2"} ${gradeColor(result.grade)}`}>
                <p className="text-[10px] font-semibold uppercase tracking-wide opacity-80">{compactVertical ? "Nota" : "Nota evaluacion"}</p>
                <p className={`${compactVertical ? "text-lg" : "text-xl"} font-bold leading-none`}>{result.grade}<span className="text-sm opacity-75">/5</span></p>
              </div>
            </div>
          </div>
          <div className="mb-3 grid grid-cols-4 gap-2">
            <ResultMetric active={reportFilter === "all"} onClick={() => { setReportFilter("all"); setReportIndex(0); }} label="Preguntas" value={String(result.totalQuestions)} />
            <ResultMetric active={reportFilter === "correct"} onClick={() => { setReportFilter("correct"); setReportIndex(0); }} label="Acertadas" value={String(resultAnswers.filter((a) => a.score >= 0.999).length)} />
            <ResultMetric active={reportFilter === "partial"} onClick={() => { setReportFilter("partial"); setReportIndex(0); }} label="Parciales" value={String(resultAnswers.filter((a) => a.score > 0 && a.score < 0.999).length)} />
            <ResultMetric active={reportFilter === "failed"} onClick={() => { setReportFilter("failed"); setReportIndex(0); }} label="Fallidas" value={String(resultAnswers.filter((a) => a.score <= 0).length)} />
          </div>
          <div className="min-h-0">
            <div className="grid gap-2 xl:grid-cols-2">
            {reportAnswers.slice(reportIndex, reportIndex + reportPageSize).map((answer, index) => {
              const question = answer.question ? parseQuestion(answer.question) : null;
              const realIndex = reportIndex + index;
              return (
                <article key={`${answer.questionId}-${index}`} className={`rounded-xl border ${compactVertical ? "p-2" : "p-3"} ${feedbackTone(answer.score)}`}>
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <h3 className="font-semibold">Pregunta {realIndex + 1} de {resultAnswers.length}</h3>
                    <span className={answer.score >= 0.999 ? "text-emerald-300" : answer.score > 0 ? "text-orange-300" : "text-rose-300"}>{feedbackLabel(answer.score)}</span>
                  </div>
                  <p className={`${compactVertical ? "mb-2" : "mb-3"} text-sm leading-relaxed`}>{question ? displayQuestionText(question.content.text) : answer.questionId}</p>
                  <div className={`grid gap-2 text-xs ${compactVertical ? "grid-cols-2" : ""}`}>
                    <div className={`rounded-lg bg-black/20 ${compactVertical ? "p-2" : "p-3"}`}>
                      <p className="mb-1 text-xs uppercase tracking-wide text-zinc-500">Tu respuesta</p>
                      <FormattedAnswer answer={answer.userAnswer} question={question} />
                    </div>
                    <div className={`rounded-lg bg-black/20 ${compactVertical ? "p-2" : "p-3"}`}>
                      <p className="mb-1 text-xs uppercase tracking-wide text-zinc-500">Respuesta correcta</p>
                      <FormattedAnswer answer={answer.correctAnswer} question={question} />
                    </div>
                  </div>
                  <p className="mt-2 rounded-lg bg-white/5 p-2 text-xs leading-relaxed">
                    {learningText(answer.explanation, answer.correctAnswer)}
                  </p>
                  {question && <CitationButton question={answer.question} onOpen={setSourceModal} compact />}
                </article>
              );
            })}
            </div>
            <div className="mt-3 flex items-center justify-between">
              <button disabled={reportIndex === 0} onClick={() => setReportIndex(Math.max(0, reportIndex - reportPageSize))} className="rounded-xl border border-white/10 px-4 py-2 disabled:opacity-40">Anterior</button>
              <span className="text-sm text-zinc-500">{Math.min(reportIndex + reportPageSize, reportAnswers.length)}/{reportAnswers.length}</span>
              <button disabled={reportIndex + reportPageSize >= reportAnswers.length} onClick={() => setReportIndex(Math.min(Math.max(reportAnswers.length - reportPageSize, 0), reportIndex + reportPageSize))} className="rounded-xl bg-teal-400 px-4 py-2 font-semibold text-zinc-950 shadow-[0_0_24px_rgba(45,212,191,0.28)] transition hover:bg-teal-300 disabled:bg-transparent disabled:text-zinc-500 disabled:shadow-none disabled:opacity-50">Siguiente</button>
            </div>
          </div>
        </section>
      )}

      {user.role === "admin" && !assistantOpen && !adminQuestionSetView && (
        <section className="panel mt-5 rounded-2xl p-5">
          <div className="mb-4 flex items-center gap-2"><Settings className="text-teal-300" /><h2 className="text-xl font-semibold">Admin</h2></div>
          <div className="mb-5 grid max-w-3xl items-end gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
            <label className="grid gap-2 text-sm">
              Modelo de IA
              <select value={selectedModel} onChange={(event) => setSelectedModel(event.target.value)} className="rounded-lg border border-white/10 bg-black/30 p-3">
                {aiModelOptions.map((model) => (
                  <option key={model.id} value={model.id}>{model.label} - {model.tone}</option>
                ))}
              </select>
            </label>
            <button onClick={refreshAIModels} className="rounded-xl border border-white/10 px-5 py-3 font-semibold hover:bg-white/10">Validar modelos IA</button>
          </div>
          <div className="mb-5 grid gap-3 sm:grid-cols-4">
            {[
              ["cant_max_preguntas_bd", "Max. preguntas guardadas"],
              ["cant_max_preguntas_cuestionario", "Max. evaluacion"],
              ["cant_hojas_preguntas_doc", "Hojas documento"],
              ["history_page_size", "Historial por pagina"]
            ].map(([key, label]) => (
              <label key={key} className="grid gap-2 text-sm">
                {label}
                <input type="number" min={1} value={adminSettingsDraft[key] ?? ""} onChange={(event) => setAdminSettingsDraft((prev) => ({ ...prev, [key]: event.target.value }))} className="rounded-lg border border-white/10 bg-black/30 p-3" />
              </label>
            ))}
          </div>
          <label className={`card mb-5 flex max-w-2xl cursor-pointer items-center justify-between gap-4 p-4 text-sm transition ${adminSettingsDraft.habilitar_revision_preguntas === "true" ? "border-teal-300/45 bg-teal-400/10" : "inactive-option hover:border-teal-300/35"}`}>
            <span>
              <span className="block text-base font-bold">Revisión de preguntas con IA</span>
              <span className="text-sm text-zinc-400">Activa una segunda revisión de calidad. Consume tokens adicionales.</span>
            </span>
            <input className="sr-only" type="checkbox" checked={adminSettingsDraft.habilitar_revision_preguntas === "true"} onChange={(event) => setAdminSettingsDraft((prev) => ({ ...prev, habilitar_revision_preguntas: String(event.target.checked) }))} />
            <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl border-2 transition ${adminSettingsDraft.habilitar_revision_preguntas === "true" ? "border-teal-300 bg-teal-400 text-zinc-950 shadow-[0_0_24px_rgba(45,212,191,0.28)]" : "border-white/15 bg-white/5"}`}>
              {adminSettingsDraft.habilitar_revision_preguntas === "true" ? <Check size={28} strokeWidth={3.2} /> : null}
            </span>
          </label>
          <label className={`card mb-5 flex max-w-2xl cursor-pointer items-center justify-between gap-4 p-4 text-sm transition ${adminSettingsDraft.habilitar_extraccion_temas_documento_ia === "true" ? "border-sky-300/45 bg-sky-400/10" : "inactive-option hover:border-sky-300/35"}`}>
            <span>
              <span className="block text-base font-bold">Extraer temas del documento con IA</span>
              <span className="text-sm text-zinc-400">Permite sugerir temas usando IA. Consume tokens y reemplaza la busqueda local.</span>
            </span>
            <input className="sr-only" type="checkbox" checked={adminSettingsDraft.habilitar_extraccion_temas_documento_ia === "true"} onChange={(event) => setAdminSettingsDraft((prev) => ({ ...prev, habilitar_extraccion_temas_documento_ia: String(event.target.checked) }))} />
            <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl border-2 transition ${adminSettingsDraft.habilitar_extraccion_temas_documento_ia === "true" ? "border-sky-300 bg-sky-400 text-zinc-950 shadow-[0_0_24px_rgba(56,189,248,0.24)]" : "border-white/15 bg-white/5"}`}>
              {adminSettingsDraft.habilitar_extraccion_temas_documento_ia === "true" ? <Check size={28} strokeWidth={3.2} /> : null}
            </span>
          </label>
          <div className="mb-3">
            <h3 className="text-base font-bold">Tipos de preguntas habilitadas</h3>
            <p className="text-sm text-zinc-400">Selecciona los formatos que la app puede usar al generar evaluaciones.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-5">
            {typeSettings.map((item, index) => (
              <label key={item.type} className={`card flex cursor-pointer items-center justify-between gap-3 p-4 text-sm font-bold capitalize transition ${item.enabled ? "border-teal-300/45 bg-teal-400/10" : "inactive-option hover:border-teal-300/35"}`}>
                {questionTypeLabel(item.type)}
                <input className="sr-only" type="checkbox" checked={item.enabled} onChange={(e) => setTypeSettings(typeSettings.map((x, i) => i === index ? { ...x, enabled: e.target.checked } : x))} />
                <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl border-2 transition ${item.enabled ? "border-teal-300 bg-teal-400 text-zinc-950 shadow-[0_0_20px_rgba(45,212,191,0.24)]" : "border-white/15 bg-white/5"}`}>
                  {item.enabled ? <Check size={25} strokeWidth={3.2} /> : null}
                </span>
              </label>
            ))}
          </div>
          <div className="mt-5 flex justify-end">
            <button onClick={saveAdminConfiguration} className="rounded-xl bg-teal-400 px-5 py-3 font-semibold text-zinc-950">Guardar configuracion</button>
          </div>
        </section>
      )}

      {false && (
        <section className="panel mt-5 rounded-2xl p-5">
          <h2 className="mb-4 text-xl font-semibold">Cuestionarios guardados</h2>
          <div className="grid gap-2 md:grid-cols-2">
            {questionSets.map((set) => (
              <button key={set.id} onClick={() => void openSavedQuestionSet(set)} className="card p-3 text-left transition hover:border-teal-400/40 hover:bg-teal-400/10">
                <p className="font-semibold">{set.topic}</p>
                <p className="mt-1 text-xs text-zinc-400">{new Date(set.createdAt).toLocaleString()} - {set.totalQuestions} preguntas</p>
                <p className="mt-2 text-xs text-zinc-500">Facil: {set.difficultyCounts.facil} · Media: {set.difficultyCounts.media} · Dificil: {set.difficultyCounts.dificil}</p>
              </button>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}

function Toast({ type, text }: { type: "success" | "error" | "info"; text: string }) {
  const tone = type === "success" ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-100" : type === "error" ? "border-rose-500/30 bg-rose-500/15 text-rose-100" : "border-sky-500/30 bg-sky-500/15 text-sky-100";
  return (
    <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} className={`fixed bottom-5 right-5 z-50 max-w-md rounded-xl border px-4 py-3 shadow-2xl backdrop-blur ${tone}`}>
      {text}
    </motion.div>
  );
}

function ProfileModal({
  user,
  profileName,
  setProfileName,
  profileAvatar,
  setProfileAvatar,
  profileAvatarPreview,
  profileAdminPassword,
  setProfileAdminPassword,
  profileAdminVerified,
  profileAdminPasswordError,
  setProfileAdminPasswordError,
  onVerifyAdminPassword,
  onClose,
  onSave
}: {
  user: User;
  profileName: string;
  setProfileName: (value: string) => void;
  profileAvatar: File | null;
  setProfileAvatar: (value: File | null) => void;
  profileAvatarPreview: string;
  profileAdminPassword: string;
  setProfileAdminPassword: (value: string) => void;
  profileAdminVerified: boolean;
  profileAdminPasswordError: string;
  setProfileAdminPasswordError: (value: string) => void;
  onVerifyAdminPassword: () => Promise<void>;
  onClose: () => void;
  onSave: () => Promise<void>;
}) {
  const avatarSrc = profileAvatarPreview || user.avatarPath || "";
  const lockedAdminProfile = user.role === "admin" && !profileAdminVerified;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur-sm">
      <section className="panel w-full max-w-lg rounded-2xl p-5">
        <div className="mb-5 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold">Perfil de usuario</h2>
            <p className="mt-1 text-sm text-zinc-400">{lockedAdminProfile ? "Valida tu acceso para modificar el perfil administrador." : "Actualiza el nombre y la imagen que se muestran en la aplicacion."}</p>
          </div>
          <BackButton onClick={onClose} compact />
        </div>
        {lockedAdminProfile ? (
          <div className="rounded-2xl border border-teal-300/25 bg-teal-400/10 p-4">
            <p className="text-base font-bold">Contraseña de administrador</p>
            <p className="mt-1 text-sm text-zinc-400">Por seguridad, confirma la contraseña antes de editar este perfil.</p>
            <input
              value={profileAdminPassword}
              onChange={(event) => { setProfileAdminPassword(event.target.value); setProfileAdminPasswordError(""); }}
              onKeyDown={(event) => event.key === "Enter" && void onVerifyAdminPassword()}
              type="password"
              autoFocus
              className="mt-4 w-full rounded-xl border border-white/10 bg-black/30 p-3 outline-none focus:border-teal-300/70"
              placeholder="Escribe la contraseña"
            />
            {profileAdminPasswordError && (
              <div className="mt-3 rounded-xl border border-rose-400/40 bg-rose-500/15 px-3 py-2 text-sm font-semibold text-rose-100">
                {profileAdminPasswordError}
              </div>
            )}
            <div className="mt-4 flex justify-end gap-2">
              <BackButton onClick={onClose} />
              <button disabled={!profileAdminPassword.trim()} onClick={() => void onVerifyAdminPassword()} className="rounded-xl bg-teal-400 px-4 py-2 text-sm font-semibold text-zinc-950 disabled:opacity-40">Validar</button>
            </div>
          </div>
        ) : (
          <>
        <div className="grid gap-4 sm:grid-cols-[120px_minmax(0,1fr)]">
          <div className="grid justify-items-center gap-3">
            <div className="grid h-24 w-24 place-items-center overflow-hidden rounded-2xl border border-white/10 bg-teal-400/10 text-2xl font-bold text-teal-200">
              {avatarSrc ? <img src={avatarSrc} alt={profileName || user.name} className="h-full w-full object-cover" /> : initials(profileName || user.name)}
            </div>
            <label className="cursor-pointer rounded-xl border border-white/10 px-3 py-2 text-center text-xs font-semibold hover:bg-white/10">
              Buscar imagen
              <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(event) => setProfileAvatar(event.target.files?.[0] ?? null)} />
            </label>
            {profileAvatar && <button onClick={() => setProfileAvatar(null)} className="text-xs text-zinc-400 hover:text-rose-300">Quitar seleccion</button>}
          </div>
          <label className="grid content-start gap-2 text-sm">
            Nombre del usuario
            <input value={profileName} onChange={(event) => setProfileName(event.target.value)} className="rounded-lg border border-white/10 bg-black/30 p-3" />
            <span className="text-xs text-zinc-400">Formatos de imagen permitidos: JPG, PNG o WEBP.</span>
          </label>
        </div>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <BackButton onClick={onClose} />
          <button disabled={!profileName.trim()} onClick={() => void onSave()} className="rounded-xl bg-teal-400 px-4 py-2 text-sm font-semibold text-zinc-950 disabled:opacity-40">Guardar perfil</button>
        </div>
          </>
        )}
      </section>
    </div>
  );
}

function ReevaluateModal({
  difficulty,
  setDifficulty,
  availableQuestions,
  questionCount,
  setQuestionCount,
  onClose,
  onStart
}: {
  difficulty: DifficultyChoice;
  setDifficulty: (value: DifficultyChoice) => Promise<void>;
  availableQuestions: Question[];
  questionCount: number;
  setQuestionCount: (value: number) => void;
  onClose: () => void;
  onStart: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur-sm">
      <section className="panel w-full max-w-lg rounded-2xl p-5">
        <div className="mb-3 flex items-start justify-between gap-3">
          <h2 className="text-xl font-bold">Volver a evaluar</h2>
          <BackButton onClick={onClose} compact />
        </div>
        <p className="mt-1 text-sm text-zinc-400">Usa preguntas ya guardadas en la base de datos. No se llamará a la IA.</p>
        <label className="mt-4 grid gap-2 text-sm">
          Dificultad
          <select value={difficulty} onChange={(event) => void setDifficulty(event.target.value as DifficultyChoice)} className="rounded-lg border border-white/10 bg-black/30 p-3">
            <option value="aleatoria">Aleatoria</option>
            <option value="facil">Facil</option>
            <option value="media">Media</option>
            <option value="dificil">Dificil</option>
          </select>
        </label>
        <div className="mt-4">
          <p className="mb-2 text-sm text-zinc-400">Preguntas disponibles: {availableQuestions.length}</p>
          <input disabled={availableQuestions.length === 0} type="range" min={availableQuestions.length ? 1 : 0} max={availableQuestions.length || 0} value={questionCount || 0} onChange={(event) => setQuestionCount(Number(event.target.value))} className="w-full" />
          <p className="text-sm">Cantidad: {questionCount || 0}</p>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <BackButton onClick={onClose} />
          <button disabled={availableQuestions.length === 0 || questionCount === 0} onClick={onStart} className="rounded-xl bg-teal-400 px-4 py-2 font-semibold text-zinc-950 disabled:opacity-40">Iniciar</button>
        </div>
      </section>
    </div>
  );
}

function ProgressOverlay({ title, progress }: { title: string; progress: { value: number; label: string } }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/72 p-4 backdrop-blur-md">
      <div className="panel w-full max-w-md rounded-2xl p-6">
        <div className="mb-5 flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-xl bg-teal-400/15 text-teal-300">
            <Loader2 className="animate-spin" />
          </div>
          <div>
            <h2 className="text-lg font-semibold">{title}</h2>
            <p className="text-sm text-zinc-400">{progress.label}</p>
          </div>
        </div>
        <div className="h-3 overflow-hidden rounded-full bg-white/10">
          <motion.div
            className="h-full rounded-full bg-gradient-to-r from-teal-300 via-sky-300 to-violet-300"
            initial={{ width: 0 }}
            animate={{ width: `${progress.value}%` }}
            transition={{ duration: 0.45 }}
          />
        </div>
        <div className="mt-3 flex justify-between text-xs text-zinc-500">
          <span>Procesando</span>
          <span>{progress.value}%</span>
        </div>
      </div>
    </div>
  );
}

async function readJson(response: Response) {
  const text = await response.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`Respuesta invalida del servidor (${response.status}). ${text.slice(0, 180)}`);
  }
}

function parseQuestion(q: Question) {
  const options = q.optionsJson ? JSON.parse(q.optionsJson) : [];
  const rawCorrect = JSON.parse(q.correctAnswersJson) as string[];
  const correctAnswers = rawCorrect.map((answer) => normalizeStoredAnswer(answer, q.type, options));
  const normalizedOptions = q.type === "boolean" && options.length === 0
    ? [{ id: "A", text: "Verdadero" }, { id: "B", text: "Falso" }]
    : options;
  return {
    ...q,
    content: JSON.parse(q.contentJson),
    options: normalizedOptions,
    correctAnswers
  };
}

function normalizeStoredAnswer(answer: string, type: string, options: Array<{ id: string; text: string }>) {
  if (type === "boolean") {
    const normalized = String(answer).toLowerCase().trim();
    if (["true", "verdadero", "v", "si", "sí", "a"].includes(normalized)) return "A";
    if (["false", "falso", "f", "no", "b"].includes(normalized)) return "B";
  }
  const match = options.find((option) => option.id === answer || option.text.toLowerCase() === String(answer).toLowerCase());
  return match?.id ?? answer;
}

function scoreQuestion(question: any, selected: string[]) {
  if (question.type === "single" || question.type === "boolean") return selected[0] === question.correctAnswers[0] ? 1 : 0;
  if (question.type === "multi") {
    const correct = new Set<string>(question.correctAnswers);
    const chosen = new Set(selected);
    const correctHits = [...chosen].filter((x) => correct.has(x)).length;
    const wrongHits = [...chosen].filter((x) => !correct.has(x)).length;
    const missed = [...correct].filter((x) => !chosen.has(x)).length;
    if (wrongHits === 0 && missed === 0) return 1;
    return Math.max(0, correctHits / correct.size - wrongHits / Math.max(question.options.length, 1));
  }
  if (question.type === "fill") {
    const answer = normalizeAnswer(selected[0] ?? "");
    return question.correctAnswers.some((x: string) => normalizeAnswer(x) === answer) ? 1 : 0;
  }
  return 0;
}

function feedbackTone(score: number) {
  if (score >= 0.999) return "border-emerald-500/30 bg-emerald-500/10";
  if (score >= 0.66) return "border-amber-400/40 bg-amber-400/20";
  if (score > 0) return "border-orange-500/40 bg-orange-500/20";
  return "border-rose-500/30 bg-rose-500/10";
}

function feedbackLabel(score: number) {
  if (score >= 0.999) return "Respuesta correcta";
  if (score > 0) return "Respuesta parcialmente correcta";
  return "Incorrecto";
}

function questionTypeLabel(type: string) {
  const labels: Record<string, string> = {
    single: "Pregunta con única respuesta",
    multi: "Pregunta con múltiples respuestas",
    boolean: "Verdadero o falso",
    fill: "Complete el enunciado",
    text: "Responda la pregunta"
  };
  return labels[type] ?? type;
}

function filteredReportAnswers(answers: any[], filter: "all" | "correct" | "partial" | "failed") {
  if (filter === "correct") return answers.filter((answer) => answer.score >= 0.999);
  if (filter === "partial") return answers.filter((answer) => answer.score > 0 && answer.score < 0.999);
  if (filter === "failed") return answers.filter((answer) => answer.score <= 0);
  return answers;
}

function countDifficulties(questions: Question[]) {
  return questions.reduce<Record<"facil" | "media" | "dificil", number>>((counts, question) => {
    if (question.difficulty === "facil" || question.difficulty === "media" || question.difficulty === "dificil") {
      counts[question.difficulty] += 1;
    }
    return counts;
  }, { facil: 0, media: 0, dificil: 0 });
}

function clampQuestionCount(value: number, max: number) {
  if (!max) return 0;
  if (!Number.isFinite(value)) return 1;
  return Math.min(Math.max(Math.round(value), 1), max);
}

function defaultDocumentSelection(doc: DocumentRow, maxDocumentPages: number): DocumentSelection {
  if (doc.pageCount && doc.pageCount > maxDocumentPages) return { mode: "pages", pageRange: `1-${Math.min(maxDocumentPages, doc.pageCount)}`, topic: "" };
  if (!doc.pageCount && isLongTextDocument(doc, maxDocumentPages)) return { mode: "local-topic", pageRange: "", topic: "" };
  return { mode: "all", pageRange: "", topic: "" };
}

function buildDocumentSelectionPayload(documents: DocumentRow[], selections: Record<string, DocumentSelection>, maxDocumentPages: number) {
  return documents.map((doc) => {
    const selection = selections[doc.id] ?? defaultDocumentSelection(doc, maxDocumentPages);
    return { documentId: doc.id, mode: selection.mode, pageRange: selection.pageRange, topic: selection.topic };
  });
}

function validateDocumentSelections(documents: DocumentRow[], selections: Record<string, DocumentSelection>, maxDocumentPages: number) {
  const problems: string[] = [];
  for (const doc of documents) {
    const selection = selections[doc.id] ?? defaultDocumentSelection(doc, maxDocumentPages);
    const longDocument = Boolean(doc.pageCount && doc.pageCount > maxDocumentPages) || (!doc.pageCount && isLongTextDocument(doc, maxDocumentPages));
    if (longDocument && selection.mode === "all") problems.push(`${doc.originalName}: el documento es muy extenso. Selecciona rango de paginas o un tema.`);
    if (selection.mode === "pages") {
      const parsed = parsePageRangeInput(selection.pageRange);
      if (parsed.error) problems.push(`${doc.originalName}: ${parsed.error}`);
      if (parsed.pages.length > maxDocumentPages) problems.push(`${doc.originalName}: el rango no puede superar ${maxDocumentPages} paginas.`);
      if (doc.pageCount && parsed.pages.some((page) => page > doc.pageCount!)) problems.push(`${doc.originalName}: el rango supera las ${doc.pageCount} paginas detectadas.`);
    }
    if ((selection.mode === "local-topic" || selection.mode === "ai-topic") && selection.topic.trim().length < 3) {
      problems.push(`${doc.originalName}: escribe un tema de al menos 3 caracteres.`);
    }
  }
  return problems;
}

function isLongTextDocument(doc: DocumentRow, maxDocumentPages: number) {
  return Number(doc.textLength ?? 0) > Math.max(1, maxDocumentPages) * 2500;
}

function parsePageRangeInput(value: string) {
  const pages = new Set<number>();
  const chunks = value.split(",").map((chunk) => chunk.trim()).filter(Boolean);
  if (chunks.length === 0) return { pages: [] as number[], error: "indica un rango de paginas." };
  for (const chunk of chunks) {
    if (chunk.includes("-")) {
      const [startRaw, endRaw] = chunk.split("-");
      const start = Number(startRaw);
      const end = Number(endRaw);
      if (!Number.isInteger(start) || !Number.isInteger(end) || start < 1 || end < start) return { pages: [] as number[], error: `rango invalido (${chunk}).` };
      for (let page = start; page <= end; page += 1) pages.add(page);
    } else {
      const page = Number(chunk);
      if (!Number.isInteger(page) || page < 1) return { pages: [] as number[], error: `pagina invalida (${chunk}).` };
      pages.add(page);
    }
  }
  return { pages: [...pages].sort((a, b) => a - b), error: "" };
}

function pickQuestions(questions: Question[], difficulty: DifficultyChoice, amount: number) {
  if (difficulty !== "aleatoria") return questions.filter((question) => question.difficulty === difficulty).slice(0, amount);
  const buckets = {
    facil: questions.filter((question) => question.difficulty === "facil"),
    media: questions.filter((question) => question.difficulty === "media"),
    dificil: questions.filter((question) => question.difficulty === "dificil")
  };
  const picked: Question[] = [];
  const order: Array<keyof typeof buckets> = ["facil", "media", "dificil"];
  while (picked.length < amount && order.some((key) => buckets[key].length > 0)) {
    for (const key of order) {
      const next = buckets[key].shift();
      if (next) picked.push(next);
      if (picked.length >= amount) break;
    }
  }
  return picked;
}

function displayQuestionText(text: string) {
  return text.replace(/\{\{blank_\d+\}\}/g, "__________");
}

function learningText(explanation: string, correctAnswers: string[]) {
  const trimmed = explanation.trim();
  const weak = /^La respuesta correcta es:/i.test(trimmed);
  if (!weak) return trimmed;
  return `Dato de estudio: la respuesta correcta se relaciona con ${correctAnswers.join(", ")}. Observa como este concepto ayuda a distinguir la opcion valida de las alternativas cercanas.`;
}

function CitationButton({ question, onOpen, compact = false }: { question: Question | null; onOpen: (citation: CitationDetails) => void; compact?: boolean }) {
  const citation = citationInfo(question);
  if (!citation) return null;
  return (
    <button
      type="button"
      title="Consultar fuente documental"
      aria-label="Consultar fuente documental"
      onClick={() => onOpen(citation)}
      className={`inline-grid place-items-center rounded-xl border border-sky-300/30 bg-sky-400/10 font-semibold text-sky-100 shadow-[0_0_18px_rgba(56,189,248,0.14)] transition hover:border-sky-300/60 hover:bg-sky-400/20 ${compact ? "h-8 w-8" : "h-12 w-12"}`}
    >
      <FileSearch size={compact ? 14 : 16} />
    </button>
  );
}

function citationInfo(question: Question | null) {
  if (!question || question.sourceType !== "document") return null;
  let parsedCitation: any = null;
  if (question.citationJson) {
    try {
      parsedCitation = JSON.parse(question.citationJson);
    } catch {
      parsedCitation = null;
    }
  }
  const documentName = question.documentName ?? parsedCitation?.documentName;
  const rawText = String(parsedCitation?.text ?? question.explanation ?? "").trim();
  const text = formatCitationExcerpt(rawText, Boolean(parsedCitation?.text));
  if (!documentName) return null;
  return { documentName, text: text || "Fragmento no disponible." };
}

function formatCitationExcerpt(value: string, isCitationText: boolean) {
  if (!value) return "";
  const normalized = value.replace(/\s+/g, " ").trim();
  const maxLength = 260;
  const truncated = normalized.length > maxLength;
  const slice = truncated ? normalized.slice(0, maxLength).trimEnd() : normalized;
  const startsMidSentence = isCitationText && /^[a-záéíóúñü]/.test(slice);
  const endsMidSentence = truncated && !/[.!?;:]$/.test(slice);
  return `${startsMidSentence ? "... " : ""}${slice}${endsMidSentence ? "..." : ""}`;
}

function SourceModal({ citation, onClose }: { citation: CitationDetails; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-black/72 p-4 backdrop-blur-sm">
      <section className="panel w-full max-w-2xl rounded-2xl p-5 shadow-2xl">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-sky-300">Fuente documental</p>
            <h2 className="mt-1 text-xl font-bold">{citation.documentName}</h2>
          </div>
          <button onClick={onClose} className="rounded-xl border border-teal-300/25 bg-teal-400/10 px-4 py-2 text-sm font-semibold text-teal-100 shadow-[0_0_18px_rgba(45,212,191,0.12)] transition hover:border-teal-300/60 hover:bg-teal-400/20">Cerrar</button>
        </div>
        <div className="rounded-xl border border-sky-300/20 bg-sky-400/10 p-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-sky-200">Parrafo citado</p>
          <p className="text-sm leading-relaxed text-zinc-100">{citation.text}</p>
        </div>
      </section>
    </div>
  );
}

function DashboardExperience({
  user,
  assistantOpen,
  setAssistantOpen,
  assistantStep,
  setAssistantStep,
  setSummaryFromSavedQuestionSet,
  sourceType,
  changeSource,
  topic,
  setTopic,
  setAvailableQuestions,
  selectedDocs,
  setSelectedDocs,
  documents,
  loadDocuments,
  uploadDocuments,
  removeDocument,
  documentSelections,
  setDocumentSelections,
  documentTopicSuggestions,
  documentTopicLoading,
  extractTopicsForDocument,
  maxDocumentPages,
  aiDocumentTopicsEnabled,
  documentSelectionProblems,
  canGenerate,
  generate,
  refreshQuestions,
  difficulty,
  setDifficulty,
  availableQuestions,
  availableByDifficulty,
  summaryByDifficulty,
  summaryTotal,
  maxQuestionsPerAttempt,
  selectedDifficultyAvailable,
  questionCount,
  setQuestionCount,
  description,
  createdSummary,
  startQuiz,
  evaluations,
  chartEvaluations,
  evaluationTotal,
  historyPage,
  historyPageSize,
  loadEvaluations,
  chartHeightClass,
  compactVertical,
  loadEvaluationReport,
  goBack,
  questionSets,
  filteredQuestionSets,
  questionSetSearch,
  setQuestionSetSearch,
  questionSetSourceFilter,
  setQuestionSetSourceFilter,
  openSavedQuestionSet,
  adminQuestionSetView,
  clearAdminQuestionSetView
}: {
  user: User;
  assistantOpen: boolean;
  setAssistantOpen: (value: boolean) => void;
  assistantStep: "source" | "content" | "summary";
  setAssistantStep: (value: "source" | "content" | "summary") => void;
  setSummaryFromSavedQuestionSet: (value: boolean) => void;
  sourceType: "topic" | "document";
  changeSource: (value: "topic" | "document") => void;
  topic: string;
  setTopic: (value: string) => void;
  setAvailableQuestions: (value: Question[]) => void;
  selectedDocs: string[];
  setSelectedDocs: (value: string[]) => void;
  documents: DocumentRow[];
  loadDocuments: () => Promise<void>;
  uploadDocuments: (files: FileList | null) => Promise<void>;
  removeDocument: (id: string) => Promise<void>;
  documentSelections: Record<string, DocumentSelection>;
  setDocumentSelections: (updater: Record<string, DocumentSelection> | ((prev: Record<string, DocumentSelection>) => Record<string, DocumentSelection>)) => void;
  documentTopicSuggestions: Record<string, string[]>;
  documentTopicLoading: Record<string, boolean>;
  extractTopicsForDocument: (documentId: string) => Promise<void>;
  maxDocumentPages: number;
  aiDocumentTopicsEnabled: boolean;
  documentSelectionProblems: string[];
  canGenerate: boolean;
  generate: () => Promise<void>;
  refreshQuestions: (nextDifficulty?: DifficultyChoice, questionSetId?: string | null, topicOverride?: string, sourceOverride?: "topic" | "document") => Promise<Question[]>;
  difficulty: DifficultyChoice;
  setDifficulty: (value: DifficultyChoice) => void;
  availableQuestions: Question[];
  availableByDifficulty: Record<"facil" | "media" | "dificil", number>;
  summaryByDifficulty: Record<"facil" | "media" | "dificil", number>;
  summaryTotal: number;
  maxQuestionsPerAttempt: number;
  selectedDifficultyAvailable: number;
  questionCount: number;
  setQuestionCount: (value: number) => void;
  description: string;
  createdSummary: Record<"facil" | "media" | "dificil", number> | null;
  startQuiz: () => Promise<void>;
  evaluations: Evaluation[];
  chartEvaluations: Evaluation[];
  evaluationTotal: number;
  historyPage: number;
  historyPageSize: number;
  loadEvaluations: (page?: number) => Promise<void>;
  chartHeightClass: string;
  compactVertical: boolean;
  loadEvaluationReport: (id: string) => Promise<void>;
  goBack: () => void;
  questionSets: QuestionSetRow[];
  filteredQuestionSets: QuestionSetRow[];
  questionSetSearch: string;
  setQuestionSetSearch: (value: string) => void;
  questionSetSourceFilter: "all" | "topic" | "document";
  setQuestionSetSourceFilter: (value: "all" | "topic" | "document") => void;
  openSavedQuestionSet: (set: QuestionSetRow) => Promise<void>;
  adminQuestionSetView: QuestionSetRow | null;
  clearAdminQuestionSetView: () => void;
}) {
  return (
    <div className="grid gap-4">
      {user.role !== "admin" && !assistantOpen && (
        <section className="panel rounded-2xl p-4 ring-1 ring-white/5">
          <button onClick={() => { setSummaryFromSavedQuestionSet(false); setAssistantOpen(true); setAssistantStep("source"); }} className="group flex w-full max-w-xl items-center gap-4 rounded-2xl border border-teal-300/25 bg-white/5 p-3 text-left transition hover:-translate-y-0.5 hover:border-teal-300/55 hover:bg-teal-400/10 sm:p-4">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-teal-400 text-zinc-950 shadow-[0_0_24px_rgba(45,212,191,0.22)] transition group-hover:scale-105">
              <Sparkles size={22} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-base font-bold sm:text-lg">Nueva evaluacion</span>
              <span className="mt-0.5 block text-xs leading-relaxed text-zinc-400 sm:text-sm">Tema o documentos, dificultad y cantidad de preguntas.</span>
            </span>
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/10 text-teal-300 transition group-hover:border-teal-300/50 group-hover:bg-teal-400/10">
              <ArrowRight size={18} />
            </span>
          </button>
        </section>
      )}

      {user.role !== "admin" && assistantOpen && (
        <section className="panel rounded-2xl p-5 ring-1 ring-white/5">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold uppercase tracking-wide text-teal-300">Preparacion de evaluacion</p>
              <h2 className="text-2xl font-bold">{assistantStep === "source" ? "Selecciona la fuente de información:" : assistantStep === "content" ? "Contenido del cuestionario" : "Configura la evaluacion"}</h2>
            </div>
            <div className="flex items-center gap-2">
              <BackButton onClick={goBack} />
              <button onClick={() => { setAssistantOpen(false); setAssistantStep("source"); }} className="inline-grid h-11 w-11 place-items-center rounded-xl border border-teal-300/30 bg-teal-400/10 text-teal-100 shadow-[0_0_18px_rgba(45,212,191,0.12)] transition hover:-translate-y-0.5 hover:border-teal-300/60 hover:bg-teal-400/20" title="Inicio" aria-label="Inicio"><HomeIcon size={20} /></button>
            </div>
          </div>
          <div className="mb-5 grid gap-2 sm:grid-cols-3">
            <StepPill active={assistantStep === "source"} done={assistantStep !== "source"} label="1. Fuente" />
            <StepPill active={assistantStep === "content"} done={assistantStep === "summary"} label="2. Contenido" />
            <StepPill active={assistantStep === "summary"} done={false} label="3. Intento" />
          </div>

          {assistantStep === "source" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <button onClick={() => { changeSource("topic"); setAssistantStep("content"); }} className="card min-h-40 p-5 text-left transition hover:-translate-y-0.5 hover:border-teal-400/50 hover:bg-teal-400/10">
                <Sparkles className="mb-4 text-teal-300" />
                <h3 className="text-lg font-semibold">Tema escrito</h3>
                <p className="mt-1 text-sm text-zinc-400">Escribe una idea larga si quieres. La IA resumira el nombre para historial y grafico.</p>
              </button>
              <button onClick={() => { changeSource("document"); setAssistantStep("content"); }} className="card min-h-40 p-5 text-left transition hover:-translate-y-0.5 hover:border-teal-400/50 hover:bg-teal-400/10">
                <FileText className="mb-4 text-sky-300" />
                <h3 className="text-lg font-semibold">Documentos</h3>
                <p className="mt-1 text-sm text-zinc-400">Carga o selecciona archivos. Las preguntas saldran del contenido extraido.</p>
              </button>
            </div>
          )}

          {assistantStep === "content" && (
            <div className="grid gap-4">
              {sourceType === "topic" ? (
                <label className="grid gap-2 text-sm font-semibold">
                  Tema general
                  <textarea value={topic} onChange={(e) => { setTopic(e.target.value); setAvailableQuestions([]); }} className="min-h-32 rounded-xl border border-white/10 bg-black/30 p-3 outline-none focus:border-teal-400/60" placeholder="Ejemplo: Necesito estudiar fotosintesis, partes de la celula y diferencias con respiracion celular" />
                </label>
              ) : (
                <div className="rounded-xl border border-dashed border-white/15 p-4">
                  <label className="group flex min-h-24 cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-teal-300/40 bg-teal-400/10 p-5 text-center shadow-[0_12px_28px_rgba(45,212,191,0.12)] transition hover:-translate-y-0.5 hover:border-teal-300/70 hover:bg-teal-400/15">
                    <span className="grid h-12 w-12 place-items-center rounded-2xl bg-teal-400 text-zinc-950 shadow-[0_0_24px_rgba(45,212,191,0.25)] transition group-hover:scale-105"><Upload size={22} /></span>
                    <span className="font-bold">Seleccionar documentos</span>
                    <span className="text-xs text-zinc-400">PDF, DOCX o TXT</span>
                    <input type="file" multiple accept=".pdf,.docx,.txt" className="hidden" onChange={(e) => { void uploadDocuments(e.target.files); e.currentTarget.value = ""; }} />
                  </label>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {documents.length === 0 && (
                      <div className="rounded-xl border border-white/10 bg-white/5 p-4 text-sm text-zinc-400 sm:col-span-2 xl:col-span-3">
                        Los documentos que cargues para este cuestionario apareceran aqui.
                      </div>
                    )}
                    {documents.map((doc) => {
                      const active = selectedDocs.includes(doc.id);
                      return (
                      <article key={doc.id} className={`card group grid min-h-[190px] content-start gap-3 p-4 text-sm transition ${active ? "border-teal-300/45 bg-teal-400/10" : "opacity-60 grayscale hover:opacity-85"}`}>
                        <span className="flex items-start justify-between gap-3">
                          <span className="flex min-w-0 items-center gap-3">
                            <button
                              type="button"
                              onClick={() => setSelectedDocs(active ? selectedDocs.filter((id) => id !== doc.id) : [...selectedDocs, doc.id])}
                              className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl border-2 transition ${active ? "border-teal-300 bg-teal-400 text-zinc-950 shadow-[0_0_18px_rgba(45,212,191,0.22)]" : "border-white/15 bg-white/5 text-zinc-500 hover:border-teal-300/45 hover:bg-teal-400/10"}`}
                              title={active ? "Desactivar documento" : "Activar documento"}
                              aria-label={active ? "Desactivar documento" : "Activar documento"}
                              aria-pressed={active}
                            >
                              {active ? <Check size={24} strokeWidth={3.5} /> : ""}
                            </button>
                            <DocumentFileIcon extension={doc.extension} />
                          </span>
                          <button type="button" onClick={() => void removeDocument(doc.id)} className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-rose-300/35 bg-rose-500/10 text-rose-300 transition hover:border-rose-300/70 hover:bg-rose-500/18" title="Eliminar documento" aria-label="Eliminar documento"><Trash2 size={21} /></button>
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-base font-bold">{doc.originalName}</span>
                          {doc.pageCount && <span className="mt-1 block text-xs font-semibold text-sky-200">{doc.pageCount} paginas detectadas</span>}
                          <span className="mt-2 block line-clamp-4 text-sm leading-relaxed text-zinc-400">{doc.description || "Resumen no disponible."}</span>
                        </span>
                        {active && (
                          <DocumentScopeControls
                            doc={doc}
                            selection={documentSelections[doc.id] ?? defaultDocumentSelection(doc, maxDocumentPages)}
                            setSelection={(selection) => setDocumentSelections((prev) => ({ ...prev, [doc.id]: selection }))}
                            maxDocumentPages={maxDocumentPages}
                            suggestions={documentTopicSuggestions[doc.id] ?? []}
                            loading={Boolean(documentTopicLoading[doc.id])}
                            onExtractTopics={() => extractTopicsForDocument(doc.id)}
                            aiEnabled={aiDocumentTopicsEnabled}
                          />
                        )}
                      </article>
                      );
                    })}
                  </div>
                  {documentSelectionProblems.length > 0 && (
                    <div className="mt-3 rounded-xl border border-amber-300/35 bg-amber-400/10 p-3 text-sm text-amber-100">
                      {documentSelectionProblems.map((problem) => <p key={problem}>{problem}</p>)}
                    </div>
                  )}
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                <BackButton onClick={() => setAssistantStep("source")} />
                <button disabled={!canGenerate} onClick={generate} className="rounded-xl bg-teal-400 px-5 py-3 font-semibold text-zinc-950 disabled:opacity-40">Crear cuestionario</button>
              </div>
            </div>
          )}

          {assistantStep === "summary" && (
            <div className="grid gap-4">
              <div>
                <h3 className="text-xl font-semibold">{topic || "Cuestionario creado"}</h3>
                <p className="mt-1 text-sm text-zinc-400">Selecciona como quieres responderlo. La cantidad nunca supera las preguntas disponibles.</p>
              </div>
              <div className="grid gap-3 sm:grid-cols-4">
                <SummaryCard label="Faciles" value={summaryByDifficulty.facil} />
                <SummaryCard label="Medias" value={summaryByDifficulty.media} />
                <SummaryCard label="Dificiles" value={summaryByDifficulty.dificil} />
                <SummaryCard label="Total" value={summaryTotal || availableQuestions.length} />
              </div>
              {description && <p className="rounded-xl bg-white/8 p-3 text-sm text-zinc-300">{description}</p>}
              <div className="grid items-stretch gap-4 md:grid-cols-[260px_minmax(0,1fr)]">
                <label className="grid min-h-[130px] content-between gap-3 rounded-xl border border-white/10 bg-white/5 p-3 text-sm">
                  <span className="font-semibold">Dificultad</span>
                  <select value={difficulty} onChange={async (e) => { const value = e.target.value as DifficultyChoice; const max = Math.min(maxQuestionsPerAttempt, value === "aleatoria" ? summaryTotal || availableQuestions.length : summaryByDifficulty[value]); setDifficulty(value); setQuestionCount(clampQuestionCount(max, max)); await refreshQuestions(value); }} className="h-12 rounded-lg border border-white/10 bg-black/30 px-3 outline-none focus:border-teal-400/60">
                    <option value="aleatoria">Aleatoria balanceada</option>
                    <option value="facil">Facil</option>
                    <option value="media">Media</option>
                    <option value="dificil">Dificil</option>
                  </select>
                  <span className="text-xs text-zinc-400">Selecciona el nivel.</span>
                </label>
                <label className="grid min-h-[130px] content-between gap-3 rounded-xl border border-white/10 bg-white/5 p-3 text-sm">
                  <span className="font-semibold">Cantidad de preguntas</span>
                  <div className="grid items-center gap-3 sm:grid-cols-[120px_minmax(0,1fr)]">
                    <input type="number" min={selectedDifficultyAvailable ? 1 : 0} max={selectedDifficultyAvailable} value={questionCount || 0} onChange={(e) => setQuestionCount(clampQuestionCount(Number(e.target.value), selectedDifficultyAvailable))} className="h-12 rounded-lg border border-white/10 bg-black/30 px-3 outline-none focus:border-teal-400/60" />
                    <input disabled={selectedDifficultyAvailable === 0} type="range" min={selectedDifficultyAvailable ? 1 : 0} max={selectedDifficultyAvailable || 0} value={questionCount || 0} onChange={(e) => setQuestionCount(clampQuestionCount(Number(e.target.value), selectedDifficultyAvailable))} className="w-full accent-teal-400" />
                  </div>
                  <span className="text-xs text-zinc-400">Maximo disponible: {selectedDifficultyAvailable}</span>
                </label>
              </div>
              <button disabled={availableQuestions.length === 0 || questionCount === 0} onClick={() => startQuiz()} className="w-fit rounded-xl bg-teal-400 px-5 py-3 font-semibold text-zinc-950 disabled:opacity-40">Iniciar evaluacion</button>
            </div>
          )}
        </section>
      )}

      {user.role === "admin" && adminQuestionSetView && (
        <AdminQuestionSetDetail
          questionSet={adminQuestionSetView}
          questions={availableQuestions}
          onClose={clearAdminQuestionSetView}
          onBack={goBack}
        />
      )}

      {!assistantOpen && !adminQuestionSetView && <DashboardCharts evaluations={evaluations} chartEvaluations={chartEvaluations} evaluationTotal={evaluationTotal} historyPage={historyPage} historyPageSize={historyPageSize} loadEvaluations={loadEvaluations} chartHeightClass={chartHeightClass} compactVertical={compactVertical} loadEvaluationReport={loadEvaluationReport} />}

      {!assistantOpen && !adminQuestionSetView && questionSets.length > 0 && (
        <SavedQuestionSetsPanel
          filteredQuestionSets={filteredQuestionSets}
          questionSetSearch={questionSetSearch}
          setQuestionSetSearch={setQuestionSetSearch}
          questionSetSourceFilter={questionSetSourceFilter}
          setQuestionSetSourceFilter={setQuestionSetSourceFilter}
          openSavedQuestionSet={openSavedQuestionSet}
        />
      )}

    </div>
  );
}

function ResultMetric({ label, value, onClick, active }: { label: string; value: string; onClick?: () => void; active?: boolean }) {
  return (
    <button data-metric={label.toLowerCase()} onClick={onClick} className={`card p-2 text-left transition hover:border-teal-400/40 hover:bg-teal-400/10 sm:p-4 ${active ? "border-teal-400/50 bg-teal-400/10" : ""}`}>
      <p className="text-[10px] uppercase tracking-wide text-zinc-500 sm:text-xs">{label}</p>
      <p className="mt-1 text-xl font-bold sm:text-2xl">{value}</p>
    </button>
  );
}

function BackButton({ onClick, compact = false }: { onClick: () => void; compact?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={`inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 font-semibold text-zinc-200 shadow-sm transition hover:-translate-y-0.5 hover:border-teal-300/45 hover:bg-teal-400/10 ${compact ? "h-11 px-2 text-xs" : "h-11 px-3 text-sm"}`}
      title="Atrás"
      aria-label="Atrás"
    >
      <ArrowLeft size={compact ? 16 : 18} />
      {!compact && <span>Atrás</span>}
    </button>
  );
}

function AdminQuestionSetDetail({ questionSet, questions, onClose, onBack }: { questionSet: QuestionSetRow; questions: Question[]; onClose: () => void; onBack: () => void }) {
  return (
    <section className="panel rounded-2xl p-5 ring-1 ring-white/5">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-teal-300">Consulta de cuestionario</p>
          <h2 className="text-2xl font-bold">{questionSet.topic}</h2>
          <p className="mt-1 text-sm text-zinc-400">
            Creado por {questionSet.user?.name ?? "Usuario sin nombre"} - {new Date(questionSet.createdAt).toLocaleString()}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <BackButton onClick={onBack} />
          <button onClick={onClose} className="rounded-xl border border-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/10">Volver</button>
        </div>
      </div>

      <div className="mb-4 grid gap-3 sm:grid-cols-4">
        <SummaryCard label="Faciles" value={questionSet.difficultyCounts.facil} />
        <SummaryCard label="Medias" value={questionSet.difficultyCounts.media} />
        <SummaryCard label="Dificiles" value={questionSet.difficultyCounts.dificil} />
        <SummaryCard label="Total" value={questionSet.totalQuestions} />
      </div>

      <div className="mb-4 grid gap-3 md:grid-cols-3">
        <div className="card p-3">
          <p className="text-xs uppercase tracking-wide text-zinc-500">Fuente</p>
          <p className="mt-1 font-semibold">{questionSet.sourceType === "document" ? "Documentos" : "Tema escrito"}</p>
        </div>
        <div className="card p-3">
          <p className="text-xs uppercase tracking-wide text-zinc-500">Modelo IA</p>
          <p className="mt-1 font-semibold">{questionSet.aiModel ?? "No registrado"}</p>
        </div>
        <div className="card p-3">
          <p className="text-xs uppercase tracking-wide text-zinc-500">Evaluaciones</p>
          <p className="mt-1 font-semibold">{questionSet.totalEvaluations}</p>
        </div>
      </div>

      {questionSet.description && <p className="mb-4 rounded-xl bg-white/8 p-3 text-sm leading-relaxed text-zinc-300">{questionSet.description}</p>}

      <div className="grid gap-3 lg:grid-cols-2">
        {questions.length === 0 && (
          <div className="card p-4 text-sm text-zinc-400 lg:col-span-2">No hay preguntas activas para consultar en este cuestionario.</div>
        )}
        {questions.map((question, index) => {
          const parsed = parseQuestion(question);
          return (
            <article key={question.id} className="card p-4">
              <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                <h3 className="font-bold">Pregunta {index + 1}</h3>
                <span className="rounded-lg border border-white/10 px-2 py-1 text-xs font-semibold text-zinc-300">{questionTypeLabel(question.type)} - {question.difficulty}</span>
              </div>
              <p className="text-sm leading-relaxed">{displayQuestionText(parsed.content.text)}</p>
              {parsed.options.length > 0 && (
                <div className="mt-3 grid gap-2">
                  {parsed.options.map((option: any) => (
                    <p key={option.id} className={`rounded-lg border p-2 text-sm ${parsed.correctAnswers.includes(option.id) ? "border-emerald-400/35 bg-emerald-400/10" : "border-white/10 bg-white/5"}`}>
                      <span className="font-bold">{option.id}.</span> {option.text}
                    </p>
                  ))}
                </div>
              )}
              <div className="mt-3 rounded-lg bg-white/5 p-3 text-sm">
                <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Respuesta correcta</p>
                <FormattedAnswer answer={parsed.correctAnswers} question={parsed} />
              </div>
              {question.explanation && <p className="mt-3 text-sm leading-relaxed text-zinc-400">{question.explanation}</p>}
            </article>
          );
        })}
      </div>
    </section>
  );
}

function SummaryCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="card p-3">
      <p className="text-xs uppercase tracking-wide text-zinc-500">{label}</p>
      <p className="mt-1 text-2xl font-bold">{value}</p>
    </div>
  );
}

function StepPill({ label, active, done }: { label: string; active: boolean; done: boolean }) {
  return (
    <div className={`rounded-xl border px-4 py-3 text-base font-bold shadow-sm transition ${active ? "border-2 border-sky-400 bg-sky-400/20 text-sky-100 shadow-[0_0_24px_rgba(56,189,248,0.24)]" : done ? "border-2 border-emerald-400 bg-emerald-400/16 text-emerald-100" : "border-white/10 bg-white/5 text-zinc-400"}`}>
      {label}
    </div>
  );
}

function DocumentScopeControls({
  doc,
  selection,
  setSelection,
  maxDocumentPages,
  suggestions,
  loading,
  onExtractTopics,
  aiEnabled
}: {
  doc: DocumentRow;
  selection: DocumentSelection;
  setSelection: (selection: DocumentSelection) => void;
  maxDocumentPages: number;
  suggestions: string[];
  loading: boolean;
  onExtractTopics: () => void;
  aiEnabled: boolean;
}) {
  const isLongDocument = Boolean(doc.pageCount && doc.pageCount > maxDocumentPages) || (!doc.pageCount && isLongTextDocument(doc, maxDocumentPages));
  const canUsePages = Boolean(doc.pageCount);
  const topicMode = aiEnabled ? "ai-topic" : "local-topic";
  return (
    <div className="mt-2 grid gap-3 rounded-xl border border-white/10 bg-black/15 p-3" onClick={(event) => event.stopPropagation()}>
      <div>
        <p className="text-sm font-bold">Contenido a evaluar</p>
        <p className="mt-1 text-xs leading-relaxed text-zinc-400">
          {isLongDocument && canUsePages
            ? `Este documento supera ${maxDocumentPages} paginas. Selecciona un rango o un tema.`
            : isLongDocument
              ? "Este documento es extenso y no se pudo detectar paginas. Selecciona un tema para acotar el cuestionario."
            : "Se usara todo el contenido, salvo que quieras acotarlo."}
        </p>
      </div>
      <div className="grid gap-2">
        <label className={`flex items-center gap-2 text-sm ${isLongDocument ? "opacity-45" : ""}`}>
          <input type="radio" disabled={isLongDocument} checked={selection.mode === "all"} onChange={() => setSelection({ mode: "all", pageRange: "", topic: "" })} />
          {isLongDocument ? "Todo el contenido no disponible para documentos extensos" : "Todo el contenido"}
        </label>
        {canUsePages && (
          <label className="grid gap-2 text-sm">
            <span className="flex items-center gap-2">
              <input type="radio" checked={selection.mode === "pages"} onChange={() => setSelection({ ...selection, mode: "pages" })} />
              Rango de paginas
            </span>
            {selection.mode === "pages" && (
              <input
                value={selection.pageRange}
                onChange={(event) => setSelection({ ...selection, pageRange: event.target.value })}
                className="rounded-lg border border-white/10 bg-black/30 px-3 py-2"
                placeholder={`Ejemplo: 1-${Math.min(maxDocumentPages, doc.pageCount ?? maxDocumentPages)}`}
              />
            )}
          </label>
        )}
        <label className="grid gap-2 text-sm">
          <span className="flex items-center gap-2">
            <input type="radio" checked={selection.mode === topicMode} onChange={() => setSelection({ ...selection, mode: topicMode })} />
            Buscar por tema
          </span>
          {selection.mode === topicMode && (
            <input
              value={selection.topic}
              onChange={(event) => setSelection({ ...selection, topic: event.target.value })}
              className="rounded-lg border border-white/10 bg-black/30 px-3 py-2"
              placeholder="Ejemplo: mitocondria, independencia, tabla periodica"
            />
          )}
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" disabled={loading} onClick={(event) => { event.preventDefault(); onExtractTopics(); }} className="rounded-xl border border-sky-300/30 bg-sky-400/10 px-3 py-2 text-xs font-bold text-sky-100 transition hover:border-sky-300/60 hover:bg-sky-400/18 disabled:opacity-50">
          {loading ? "Extrayendo..." : "Extraer temas del documento"}
        </button>
        <span className="text-xs text-zinc-500">{aiEnabled ? "Usa IA y consume tokens." : "Busqueda local sin tokens."}</span>
      </div>
      {suggestions.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {suggestions.map((topic) => (
            <button
              key={topic}
              type="button"
              onClick={(event) => {
                event.preventDefault();
                setSelection({ ...selection, mode: topicMode, topic });
              }}
              className="rounded-full border border-teal-300/25 bg-teal-400/10 px-3 py-1 text-xs font-semibold text-teal-100 hover:border-teal-300/60"
            >
              {topic}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function DashboardCharts({ evaluations, chartEvaluations, evaluationTotal, historyPage, historyPageSize, loadEvaluations, chartHeightClass, compactVertical, loadEvaluationReport }: { evaluations: Evaluation[]; chartEvaluations: Evaluation[]; evaluationTotal: number; historyPage: number; historyPageSize: number; loadEvaluations: (page?: number) => Promise<void>; chartHeightClass: string; compactVertical: boolean; loadEvaluationReport: (id: string) => Promise<void> }) {
  const [chartReady, setChartReady] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [chartWidth, setChartWidth] = useState(0);
  const [chartHeight, setChartHeight] = useState(0);
  const chartFrameRef = useRef<HTMLDivElement | null>(null);
  const fallbackChartWidth = typeof window !== "undefined" ? Math.max(360, Math.min(1400, window.innerWidth - 420)) : 720;
  const measuredChartWidth = chartWidth || fallbackChartWidth;
  const measuredChartHeight = chartHeight || (compactVertical ? 288 : 420);
  const compactChart = compactVertical || measuredChartWidth < 640;
  const targetBarSlot = compactChart ? 92 : 58;
  const visibleBarCount = Math.max(compactChart ? 4 : 6, Math.min(40, Math.floor(measuredChartWidth / targetBarSlot)));
  const visibleChartEvaluations = chartEvaluations.slice(0, visibleBarCount);
  const xAxisSlotWidth = measuredChartWidth / Math.max(visibleChartEvaluations.length, 1);
  const verticalAxisLabels = xAxisSlotWidth < 92;
  const xAxisHeight = verticalAxisLabels ? (compactChart ? 118 : 168) : (compactChart ? 84 : 120);
  const barSize = Math.max(32, Math.min(compactChart ? 46 : 48, Math.floor((measuredChartWidth / Math.max(visibleChartEvaluations.length, 1)) * 0.46)));
  const chartLayoutKey = `${Math.round(measuredChartWidth)}-${visibleBarCount}-${verticalAxisLabels ? "vertical" : "horizontal"}-${compactChart ? "compact" : "normal"}`;
  useEffect(() => {
    const id = window.requestAnimationFrame(() => setChartReady(true));
    return () => window.cancelAnimationFrame(id);
  }, []);
  useEffect(() => {
    const node = chartFrameRef.current;
    if (!node) return;
    let animationFrame = 0;
    const updateWidth = () => {
      window.cancelAnimationFrame(animationFrame);
      animationFrame = window.requestAnimationFrame(() => {
        const rectWidth = node.getBoundingClientRect().width;
        const rectHeight = node.getBoundingClientRect().height;
        const nextWidth = Math.round(node.clientWidth || rectWidth || 0);
        const nextHeight = Math.round(node.clientHeight || rectHeight || 0);
        if (nextWidth > 0) {
          setChartWidth((previous) => previous === nextWidth ? previous : nextWidth);
        }
        if (nextHeight > 0) {
          setChartHeight((previous) => previous === nextHeight ? previous : nextHeight);
        }
      });
    };
    updateWidth();
    const frameId = window.requestAnimationFrame(updateWidth);
    const timeoutId = window.setTimeout(updateWidth, 350);
    const observer = new ResizeObserver(updateWidth);
    observer.observe(node);
    window.addEventListener("resize", updateWidth);
    window.addEventListener("orientationchange", updateWidth);
    window.visualViewport?.addEventListener("resize", updateWidth);
    return () => {
      window.cancelAnimationFrame(animationFrame);
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(timeoutId);
      observer.disconnect();
      window.removeEventListener("resize", updateWidth);
      window.removeEventListener("orientationchange", updateWidth);
      window.visualViewport?.removeEventListener("resize", updateWidth);
    };
  }, [chartEvaluations.length, compactVertical]);

  return (
    <>
      <section className="panel rounded-none p-5 ring-1 ring-white/5">
        <h2 className="mb-4 text-xl font-semibold">Ultimos cuestionarios</h2>
        {chartEvaluations.length > 0 ? (
          <div className="min-w-0">
            <div ref={chartFrameRef} className={`${chartHeightClass} overflow-visible`}>
              {chartReady && chartWidth > 0 && chartHeight > 0 && (
                <BarChart key={chartLayoutKey} width={measuredChartWidth} height={measuredChartHeight} data={visibleChartEvaluations} margin={{ top: 18, right: 10, left: 0, bottom: verticalAxisLabels ? 8 : compactChart ? 12 : 18 }} barCategoryGap={compactChart ? 12 : 14} onClick={(state: any) => {
                  const payload = state?.activePayload?.[0]?.payload;
                  if (payload?.id) void loadEvaluationReport(payload.id);
                }}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                  <XAxis dataKey="topic" interval={0} height={xAxisHeight} tick={<HorizontalAxisTick compact={compactChart} vertical={verticalAxisLabels} slotWidth={xAxisSlotWidth} />} />
                  <YAxis domain={[0, 5]} ticks={[0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5]} tick={{ fontSize: 13, fontWeight: 600 }} />
                  <Tooltip content={<ChartTooltip />} cursor={{ fill: "rgba(255,255,255,0.08)" }} />
                  <Bar dataKey="grade" fill="#2dd4bf" radius={[4, 4, 0, 0]} barSize={barSize} className="cursor-pointer" onClick={(entry: any) => {
                    if (entry?.id) void loadEvaluationReport(entry.id);
                    if (entry?.payload?.id) void loadEvaluationReport(entry.payload.id);
                  }}>
                    {visibleChartEvaluations.map((entry) => (
                      <Cell key={entry.id} fill={chartGradeColor(entry.grade)} cursor="pointer" onClick={() => void loadEvaluationReport(entry.id)} />
                    ))}
                    <LabelList dataKey="grade" content={<GradeBarLabel />} />
                  </Bar>
                </BarChart>
              )}
            </div>
          </div>
        ) : <div className="grid h-52 place-items-center rounded-xl border border-dashed border-white/10 text-sm text-zinc-500">Aun no hay estadisticas para graficar.</div>}
      </section>

      <section className="panel rounded-2xl p-4 ring-1 ring-white/5">
        <button onClick={() => setHistoryOpen((value) => !value)} className="flex w-full items-center justify-between gap-3 text-left">
          <span>
            <span className="block text-lg font-semibold">Historial de evaluaciones</span>
            <span className="text-xs text-zinc-500">Mostrando {evaluations.length} de {evaluationTotal}</span>
          </span>
          <span className="rounded-xl border border-white/10 px-3 py-2 text-sm font-semibold text-zinc-300 hover:bg-white/10">{historyOpen ? "Ocultar" : "Ver historial"}</span>
        </button>
        {historyOpen && (
          <>
            <div className="mt-3 grid gap-2 md:grid-cols-3">
              {evaluations.map((ev) => (
                <button key={ev.id} onClick={() => void loadEvaluationReport(ev.id)} className="card grid min-w-0 content-start gap-2 p-3 text-left transition hover:border-teal-400/40 hover:bg-teal-400/10">
                  <span className="flex min-w-0 items-start justify-between gap-3">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{ev.topic}</span>
                      <span className="mt-1 block break-words text-xs text-zinc-400">{new Date(ev.createdAt).toLocaleString()}</span>
                    </span>
                    <span className={`w-fit shrink-0 rounded-lg border px-3 py-1 text-sm font-bold ${gradeColor(ev.grade)}`}>{ev.grade}</span>
                  </span>
                  <span className="mt-1 inline-flex w-fit items-center rounded-lg border border-sky-300/25 bg-sky-400/10 px-2 py-1 text-xs font-semibold text-sky-200">{ev.user?.name ?? "Usuario sin nombre"}</span>
                  <span className="text-xs text-zinc-500">{ev.questionSet?.aiModel ? `IA: ${ev.questionSet.aiModel}` : "IA: no registrada"}</span>
                  <span className="text-xs text-zinc-500">{ev.totalQuestions} preguntas</span>
                </button>
              ))}
            </div>
            {evaluationTotal > historyPageSize && (
              <div className="mt-3 flex min-w-0 flex-wrap items-center justify-between gap-2">
                <button disabled={historyPage === 0} onClick={() => void loadEvaluations(Math.max(0, historyPage - 1))} className="rounded-xl border border-white/10 px-4 py-2 text-sm font-semibold text-zinc-300 hover:bg-white/10 disabled:opacity-40">Recientes</button>
                <span className="text-xs text-zinc-500">Pagina {historyPage + 1} de {Math.max(1, Math.ceil(evaluationTotal / historyPageSize))}</span>
                <button disabled={(historyPage + 1) * historyPageSize >= evaluationTotal} onClick={() => void loadEvaluations(historyPage + 1)} className="rounded-xl border border-white/10 px-4 py-2 text-sm font-semibold text-zinc-300 hover:bg-white/10 disabled:opacity-40">Mas antiguos</button>
              </div>
            )}
          </>
        )}
      </section>
    </>
  );
}

function SavedQuestionSetsPanel({
  filteredQuestionSets,
  questionSetSearch,
  setQuestionSetSearch,
  questionSetSourceFilter,
  setQuestionSetSourceFilter,
  openSavedQuestionSet
}: {
  filteredQuestionSets: QuestionSetRow[];
  questionSetSearch: string;
  setQuestionSetSearch: (value: string) => void;
  questionSetSourceFilter: "all" | "topic" | "document";
  setQuestionSetSourceFilter: (value: "all" | "topic" | "document") => void;
  openSavedQuestionSet: (set: QuestionSetRow) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);

  return (
    <section className="panel rounded-2xl p-4 ring-1 ring-white/5">
      <button onClick={() => setOpen((value) => !value)} className="flex w-full items-center justify-between gap-3 text-left">
        <span>
          <span className="block text-lg font-semibold">Cuestionarios guardados</span>
          <span className="text-xs text-zinc-500">{filteredQuestionSets.length} cuestionarios disponibles</span>
        </span>
        <span className="rounded-xl border border-white/10 px-3 py-2 text-sm font-semibold text-zinc-300 hover:bg-white/10">{open ? "Ocultar" : "Ver cuestionarios"}</span>
      </button>
      {open && (
        <div className="mt-3 flex flex-wrap gap-2">
          <input value={questionSetSearch} onChange={(event) => setQuestionSetSearch(event.target.value)} placeholder="Buscar tema" className="rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-sm" />
          <select value={questionSetSourceFilter} onChange={(event) => setQuestionSetSourceFilter(event.target.value as "all" | "topic" | "document")} className="rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-sm">
            <option value="all">Todas las fuentes</option>
            <option value="topic">Tema</option>
            <option value="document">Documento</option>
          </select>
        </div>
      )}
      {open && (
        <div className="mt-3 grid gap-2 md:grid-cols-3">
          {filteredQuestionSets.map((set) => (
            <button key={set.id} onClick={() => void openSavedQuestionSet(set)} className="card p-3 text-left transition hover:border-teal-400/40 hover:bg-teal-400/10">
              <p className="truncate font-semibold">{set.topic}</p>
              <p className="mt-1 text-xs text-zinc-400">{new Date(set.createdAt).toLocaleString()} - {set.totalQuestions} preguntas</p>
              <p className="mt-2 inline-flex w-fit rounded-lg border border-sky-300/25 bg-sky-400/10 px-2 py-1 text-xs font-semibold text-sky-200">{set.user?.name ?? "Usuario sin nombre"}</p>
              <p className="mt-2 text-xs text-zinc-500">IA: {set.aiModel ?? "no registrada"}</p>
              <p className="mt-2 text-xs text-zinc-500">Facil: {set.difficultyCounts.facil} | Media: {set.difficultyCounts.media} | Dificil: {set.difficultyCounts.dificil}</p>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

function ChartTooltip({ active, payload }: any) {
  if (!active || !payload?.length) return null;
  const item = payload[0]?.payload;
  if (!item) return null;
  return (
    <div className="rounded-lg border border-white/10 bg-zinc-950/95 p-3 text-xs text-zinc-100 shadow-2xl">
      <p className="font-semibold text-teal-200">{item.topic}</p>
      <p className="mt-1 text-zinc-300">Fecha: {new Date(item.createdAt).toLocaleString()}</p>
      <p className="text-zinc-300">Nota: {item.grade}/5</p>
      {item.user?.name && <p className="text-zinc-400">Usuario: {item.user.name}</p>}
    </div>
  );
}

function GradeBarLabel({ x = 0, y = 0, width = 0, value }: any) {
  const centerX = Number(x) + Number(width) / 2;
  const labelY = Math.max(14, Number(y) - 8);

  return (
    <text
      className="chart-grade-label"
      x={centerX}
      y={labelY}
      textAnchor="middle"
      fill="currentColor"
      stroke="var(--chart-grade-label-stroke)"
      strokeWidth={3}
      paintOrder="stroke fill"
      fontSize={14}
      fontWeight={900}
      pointerEvents="none"
    >
      {String(value ?? "")}
    </text>
  );
}

function chartGradeColor(grade: number) {
  if (grade >= 4) return "#10b981";
  if (grade >= 3) return "#facc15";
  if (grade >= 2) return "#fb923c";
  return "#fb7185";
}

function DocumentFileIcon({ extension }: { extension?: string | null }) {
  const ext = (extension ?? "").toLowerCase();
  const iconPath = ext === "pdf"
    ? "/icons/file-pdf.svg"
    : ext === "docx" || ext === "doc"
      ? "/icons/file-word.svg"
      : ext === "txt"
        ? "/icons/file-txt.svg"
        : "";

  if (iconPath) {
    return (
      <span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-xl border border-white/10 bg-white/8 shadow-sm" title={ext.toUpperCase()}>
        <img src={iconPath} alt={ext.toUpperCase()} className="h-full w-full object-contain" />
      </span>
    );
  }

  const tone = ext === "pdf"
    ? "border-rose-400/35 bg-rose-500/15 text-rose-300"
    : ext === "docx"
      ? "border-sky-400/35 bg-sky-500/15 text-sky-300"
      : "border-zinc-400/25 bg-white/8 text-zinc-300";
  return (
    <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl border ${tone}`} title={ext ? ext.toUpperCase() : "Archivo"}>
      {ext === "txt" ? <FileText size={18} /> : <FileIcon size={18} />}
      <span className="sr-only">{ext ? ext.toUpperCase() : "Archivo"}</span>
    </span>
  );
}

function HorizontalAxisTick({ x, y, payload, compact, vertical, slotWidth }: any) {
  const value = String(payload?.value ?? "");
  const wrapText = (text: string, maxChars: number, maxLines: number) => {
    const words = text.split(/\s+/).filter(Boolean);
    const lines: string[] = [];
    let current = "";
    for (const word of words) {
      const next = current ? `${current} ${word}` : word;
      if (next.length <= maxChars) {
        current = next;
        continue;
      }
      if (current) lines.push(current);
      current = word;
    }
    if (current) lines.push(current);
    const limited = lines.slice(0, maxLines);
    if (lines.length > maxLines && limited.length) limited[limited.length - 1] = `${limited[limited.length - 1].replace(/\.*$/, "")}...`;
    return limited.length ? limited : [text];
  };
  const fontSize = compact ? 10.5 : 11.5;

  if (vertical) {
    const lines = wrapText(value, compact ? 14 : 18, compact ? 3 : 5);
    return (
      <g transform={`translate(${x},${y + (compact ? 92 : 136)}) rotate(-90)`}>
        <text textAnchor="start" fill="currentColor" fontSize={fontSize} fontWeight={800}>
          {lines.map((line, index) => (
            <tspan key={`${line}-${index}`} x={0} dy={index === 0 ? 0 : fontSize + 2}>
              {line}
            </tspan>
          ))}
        </text>
      </g>
    );
  }

  const lineCapacity = Math.max(7, Math.floor(Number(slotWidth || 80) / 7));
  const lines = wrapText(value, lineCapacity, compact ? 3 : 4);
  return (
    <g transform={`translate(${x},${y + 8})`}>
      <text textAnchor="middle" fill="currentColor" fontSize={fontSize} fontWeight={800}>
        {lines.map((line, index) => (
          <tspan key={`${line}-${index}`} x={0} dy={index === 0 ? 0 : fontSize + 2}>
            {line}
          </tspan>
        ))}
      </text>
    </g>
  );
}

function FormattedAnswer({ answer, question }: { answer: string[] | string; question: any }) {
  return (
    <div className="mt-1 grid gap-1">
      {formatAnswerValues(answer, question).map((value, index) => (
        <p key={`${value}-${index}`}>{value}</p>
      ))}
    </div>
  );
}

function formatAnswer(answer: string[] | string, question: any) {
  return formatAnswerValues(answer, question).join(", ");
}

function formatAnswerValues(answer: string[] | string, question: any) {
  const values = Array.isArray(answer) ? answer : [answer];
  if (!question?.options?.length) return values;
  return values.map((value) => {
    const option = question.options.find((item: any) => item.id === value || item.text === value);
    return option ? `${option.id}. ${option.text}` : value;
  });
}

function Celebration() {
  const pieces = Array.from({ length: 18 }, (_, index) => index);
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {pieces.map((piece) => (
        <motion.span
          key={piece}
          className="absolute left-1/2 top-6 h-2 w-2 rounded-full"
          style={{ backgroundColor: ["#2dd4bf", "#38bdf8", "#facc15", "#fb7185", "#a78bfa"][piece % 5] }}
          initial={{ x: 0, y: 0, opacity: 1, scale: 0.8 }}
          animate={{
            x: (piece - 9) * 18,
            y: 70 + (piece % 5) * 10,
            opacity: 0,
            scale: 1.2
          }}
          transition={{ duration: 0.9, ease: "easeOut" }}
        />
      ))}
    </div>
  );
}

function AnswerOptions({ question, selected, setSelected, disabled, feedback, immediate }: { question: any; selected: string[]; setSelected: (v: string[]) => void; disabled: boolean; feedback?: any | null; immediate?: (value: string) => void }) {
  if (question.type === "fill") {
    return <input disabled={disabled} value={selected[0] ?? ""} onChange={(e) => setSelected([e.target.value])} className="w-full max-w-xl rounded-xl border border-white/10 bg-black/30 p-3" placeholder="Escribe la palabra o frase que completa el espacio" />;
  }
  const shouldPulseCorrect = Boolean(feedback && feedback.score < 0.999 && ["single", "multi", "boolean"].includes(question.type));
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {question.options.map((option: any) => {
        const isSelected = selected.includes(option.id);
        const isCorrect = question.correctAnswers?.includes(option.id);
        return (
          <button
            key={option.id}
            disabled={disabled}
            onClick={() => {
              if (question.type === "multi") {
                setSelected(selected.includes(option.id) ? selected.filter((x) => x !== option.id) : [...selected, option.id]);
              } else {
                setSelected([option.id]);
                setTimeout(() => immediate?.(option.id), 0);
              }
            }}
            className={`rounded-xl border p-4 text-left transition ${isSelected ? "border-emerald-300 bg-gradient-to-r from-emerald-500 to-teal-400 text-zinc-950 shadow-[0_0_28px_rgba(45,212,191,0.35)]" : "border-white/10 bg-white/[0.045] hover:border-teal-400/50 hover:bg-white/[0.075]"} ${shouldPulseCorrect && isCorrect ? "correct-answer-pulse" : ""}`}
          >
            <span className="inline-flex w-full items-center gap-3">
              <span className={`font-bold ${isSelected ? "text-zinc-950" : "text-teal-300"}`}>{option.id}</span>
              <span className="flex-1">{option.text}</span>
              {isSelected && <span className="grid h-6 w-6 place-items-center rounded-full bg-teal-400 text-zinc-950"><Check size={14} /></span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}
