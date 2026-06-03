import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";

const prismaDir = path.join(process.cwd(), "prisma");
fs.mkdirSync(prismaDir, { recursive: true });
const db = new Database(path.join(prismaDir, "dev.db"));

db.exec(`
CREATE TABLE IF NOT EXISTS User (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'standard',
  avatarPath TEXT,
  createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS AppSetting (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS QuestionTypeSetting (
  type TEXT PRIMARY KEY NOT NULL,
  enabled BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS Document (
  id TEXT PRIMARY KEY NOT NULL,
  userId TEXT NOT NULL,
  originalName TEXT NOT NULL,
  storedPath TEXT NOT NULL,
  extension TEXT NOT NULL,
  size INTEGER NOT NULL,
  topic TEXT NOT NULL,
  description TEXT,
  pageCount INTEGER,
  status TEXT NOT NULL DEFAULT 'ready',
  extractedText TEXT,
  createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT Document_userId_fkey FOREIGN KEY (userId) REFERENCES User (id) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS Question (
  id TEXT PRIMARY KEY NOT NULL,
  userId TEXT NOT NULL,
  topic TEXT NOT NULL,
  sourceType TEXT NOT NULL,
  documentId TEXT,
  documentName TEXT,
  pageNumber INTEGER,
  type TEXT NOT NULL,
  difficulty TEXT NOT NULL,
  contentJson TEXT NOT NULL,
  optionsJson TEXT,
  correctAnswersJson TEXT NOT NULL,
  explanation TEXT NOT NULL,
  citationJson TEXT,
  active BOOLEAN NOT NULL DEFAULT true,
  createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT Question_userId_fkey FOREIGN KEY (userId) REFERENCES User (id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT Question_documentId_fkey FOREIGN KEY (documentId) REFERENCES Document (id) ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS Evaluation (
  id TEXT PRIMARY KEY NOT NULL,
  userId TEXT NOT NULL,
  topic TEXT NOT NULL,
  sourceType TEXT NOT NULL,
  difficulty TEXT NOT NULL,
  totalQuestions INTEGER NOT NULL,
  correctScore REAL NOT NULL,
  grade REAL NOT NULL,
  createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT Evaluation_userId_fkey FOREIGN KEY (userId) REFERENCES User (id) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS EvaluationAnswer (
  id TEXT PRIMARY KEY NOT NULL,
  evaluationId TEXT NOT NULL,
  questionId TEXT NOT NULL,
  userAnswerJson TEXT NOT NULL,
  correctAnswerJson TEXT NOT NULL,
  score REAL NOT NULL,
  isCorrect BOOLEAN NOT NULL,
  explanation TEXT NOT NULL,
  createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT EvaluationAnswer_evaluationId_fkey FOREIGN KEY (evaluationId) REFERENCES Evaluation (id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT EvaluationAnswer_questionId_fkey FOREIGN KEY (questionId) REFERENCES Question (id) ON DELETE CASCADE ON UPDATE CASCADE
);
`);

db.close();
