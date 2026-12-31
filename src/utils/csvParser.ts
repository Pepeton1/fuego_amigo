import { Question, IntensityLevel, QuestionType } from '../types/game';

export function parseCsvQuestions(csvText: string): Question[] {
  const lines = csvText.split(/\r?\n/);
  const questions: Question[] = [];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    // Parse CSV row with quoted field support
    const fields: string[] = [];
    let cur = '';
    let inQuotes = false;

    for (let charIdx = 0; charIdx < line.length; charIdx++) {
      const c = line[charIdx];
      if (c === '"') {
        if (inQuotes && line[charIdx + 1] === '"') {
          cur += '"';
          charIdx++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (c === ',' && !inQuotes) {
        fields.push(cur.trim());
        cur = '';
      } else {
        cur += c;
      }
    }
    fields.push(cur.trim());

    if (fields.length >= 4) {
      const id = parseInt(fields[0], 10) || i;
      const nivel = fields[1].toLowerCase() as IntensityLevel;
      const tipo = fields[2].toLowerCase() as QuestionType;
      const texto_pregunta = fields.slice(3).join(',').replace(/^"|"$/g, '').trim();

      if (texto_pregunta) {
        questions.push({
          id,
          nivel,
          tipo,
          texto_pregunta,
        });
      }
    }
  }

  return questions;
}

export function formatQuestionToCsvRow(q: Question): string {
  // Escapes quotes
  const escapedText = q.texto_pregunta.includes(',') || q.texto_pregunta.includes('"')
    ? `"${q.texto_pregunta.replace(/"/g, '""')}"`
    : q.texto_pregunta;
  return `${q.id},${q.nivel},${q.tipo},${escapedText}`;
}
