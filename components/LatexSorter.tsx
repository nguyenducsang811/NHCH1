import React, { useState, useMemo, useEffect, useRef } from 'react';
import { CURRICULUM_DATA } from '../constants';
import { CurriculumChapter } from '../types';
import { Trash2, Copy, Check, Loader2 } from 'lucide-react';

type TargetEnv = 'ex' | 'bt' | 'vd';
type SortMode = 'level_type' | 'type_level';
type BlockType = 'C' | 'F' | 'T' | 'Others';
type ActionKey = 'run' | 'noSub' | 'noSubIgnoreId' | 'cleanId' | 'ignoreId' | 'removeLg' | null;

interface StrictIdInfo {
  format: 'thcs' | 'thpt';
  gradeKey: string;
  grade: number;
  subject: '' | 'D' | 'H' | 'C';
  chapter: string;
  lesson: string;
  type: string;
  level: 'N' | 'H' | 'V' | 'C';
  id: string;
}

interface FilterState {
  enabled: boolean;
  grade: string;
  subject: string;
  chapter: string;
  lesson: string;
}

interface ParsedBlock {
  raw: string;
  content: string;
  type: BlockType;
  idStr: string;
  hash: string;
  isError: boolean;
  errorReason: string;
}

interface LatexSorterProps {
  initialInput?: string;
  onClearInitial?: () => void;
}

const SORTER_SUBJECT_MAP: Record<'D' | 'H' | 'C', string> = {
  D: 'Đại số / Xác suất - Thống kê / Tổ hợp',
  H: 'Hình học và Đo lường',
  C: 'Chuyên đề',
};

const GRADE_TO_KEY: Record<string, string> = {
  '6': '6',
  '7': '7',
  '8': '8',
  '9': '9',
  '10': '0',
  '11': '1',
  '12': '2',
};

const KEY_TO_GRADE: Record<string, number> = {
  '6': 6,
  '7': 7,
  '8': 8,
  '9': 9,
  '0': 10,
  '1': 11,
  '2': 12,
};

const LEVEL_RANK: Record<string, number> = { N: 1, H: 2, V: 3, C: 4 };
const SUBJECT_RANK: Record<string, number> = { D: 1, H: 2, C: 3 };
const ID_THCS_RE = /^([6789])-(C[0-9]+)-([0-9]+)-([0-9]+)-\(([NHVC])\)$/;
const ID_THPT_RE = /^([012])([DHC])([0-9])([NHVC])([0-9])-([0-9])$/;

function parseStrictID(idStr: string): StrictIdInfo | null {
  if (typeof idStr !== 'string') return null;
  const mid = ID_THCS_RE.exec(idStr);
  if (mid) {
    return {
      format: 'thcs',
      gradeKey: mid[1],
      grade: KEY_TO_GRADE[mid[1]],
      subject: '',
      chapter: mid[2],
      lesson: mid[3],
      type: mid[4],
      level: mid[5] as 'N' | 'H' | 'V' | 'C',
      id: idStr,
    };
  }
  const high = ID_THPT_RE.exec(idStr);
  if (high) {
    return {
      format: 'thpt',
      gradeKey: high[1],
      grade: KEY_TO_GRADE[high[1]],
      subject: high[2] as 'D' | 'H' | 'C',
      chapter: high[3],
      lesson: high[5],
      type: high[6],
      level: high[4] as 'N' | 'H' | 'V' | 'C',
      id: idStr,
    };
  }
  return null;
}

function chaptersFor(gradeKey: string, subject = ''): CurriculumChapter[] {
  const gradeData = CURRICULUM_DATA && CURRICULUM_DATA[gradeKey];
  if (!gradeData) return [];
  if ('6789'.includes(gradeKey)) {
    return Array.isArray(gradeData.chapters) ? gradeData.chapters : [];
  }
  const list = gradeData[subject as 'D' | 'H' | 'C'];
  return Array.isArray(list) ? list : [];
}

function findCurriculumPath(info: StrictIdInfo): { valid: boolean; reason?: string } {
  const gradeData = CURRICULUM_DATA && CURRICULUM_DATA[info.gradeKey];
  if (!gradeData) return { valid: false, reason: 'Không có lớp trong cây dữ liệu' };
  if (info.format === 'thpt' && !Array.isArray(gradeData[info.subject as 'D' | 'H' | 'C'])) {
    return { valid: false, reason: 'Nhánh D/H/C không có trong lớp này' };
  }
  const chapter = chaptersFor(info.gradeKey, info.subject).find(
    (item) => String(item.code) === info.chapter
  );
  if (!chapter) return { valid: false, reason: 'Không tìm thấy mã chương trong lớp/nhánh' };
  const lesson = (chapter.lessons || []).find((item) => String(item.code) === info.lesson);
  if (!lesson) return { valid: false, reason: 'Không tìm thấy mã bài trong chương' };
  const type = (lesson.types || []).find((item) => String(item.code) === info.type);
  if (!type) return { valid: false, reason: 'Không tìm thấy mã dạng bài (nút lá)' };
  return { valid: true };
}

function checkFilters(info: StrictIdInfo, filters: FilterState): { valid: boolean; reason?: string } {
  if (!filters.enabled) return { valid: true };
  if (filters.grade && Number(filters.grade) !== info.grade) {
    return { valid: false, reason: 'Không khớp bộ lọc Lớp' };
  }
  if (filters.subject && filters.subject !== info.subject) {
    return { valid: false, reason: 'Không khớp bộ lọc Nhánh (lớp 6-9 không có nhánh)' };
  }
  if (filters.chapter && filters.chapter !== info.chapter) {
    return { valid: false, reason: 'Không khớp bộ lọc Chương' };
  }
  if (filters.lesson && filters.lesson !== info.lesson) {
    return { valid: false, reason: 'Không khớp bộ lọc Bài' };
  }
  return { valid: true };
}

function validateIDCombined(
  idStr: string,
  filters: FilterState
): { valid: boolean; reason?: string } {
  const info = parseStrictID(idStr);
  if (!info) {
    return {
      valid: false,
      reason: 'ID sai khuôn: lớp 6-9 [6-C1-1-1-(N)]; lớp 10-12 [0D1N1-1]',
    };
  }
  const pathResult = findCurriculumPath(info);
  if (!pathResult.valid) return pathResult;
  const filterResult = checkFilters(info, filters);
  if (!filterResult.valid) return filterResult;
  return { valid: true };
}

function parseSortInfo(idStr: string) {
  const info = parseStrictID(idStr);
  if (!info) {
    return { cls: 99, subjRank: 99, chapter: 99, lesson: 99, type: 99, level: 99 };
  }
  return {
    cls: info.grade,
    subjRank: info.subject ? SUBJECT_RANK[info.subject] : 0,
    chapter: Number(info.chapter.replace(/^C/, '')),
    lesson: Number(info.lesson),
    type: Number(info.type),
    level: LEVEL_RANK[info.level],
  };
}

function appearsToBeId(value: string): boolean {
  return /^(?:[6789](?:-?C[0-9]+[-0-9()NHVC]*|[DHXĐT][0-9A-Z_()\-]*)|[012][A-ZĐ][0-9A-Z_()\-]*)$/i.test(
    value
  );
}

function extractLeadingID(innerContent: string): { idStr: string; reason: string } {
  const headerMatch = /^(\s*)(%?\s*(?:\[[^\]\r\n]*\]\s*)+)/.exec(innerContent);
  if (!headerMatch) {
    return { idStr: '', reason: 'Thiếu ID ở đầu môi trường' };
  }
  const tokens = Array.from(headerMatch[2].matchAll(/\[([^\]\r\n]*)\]/g)).map((token) => token[1]);
  const proper = tokens.filter((token) => parseStrictID(token));
  const looksWrong = tokens.some((token) => appearsToBeId(token) && !parseStrictID(token));
  if (looksWrong || proper.length > 1) {
    return {
      idStr: '',
      reason: looksWrong
        ? 'Có ID sai khuôn, kể cả khi cùng dòng có ID khác'
        : 'Có nhiều ID trong cùng một câu',
    };
  }
  if (proper.length === 1) return { idStr: proper[0], reason: '' };
  return {
    idStr: '',
    reason: tokens.some(appearsToBeId)
      ? 'ID không đúng một trong hai khuôn bắt buộc'
      : 'Thiếu ID hợp lệ ở đầu môi trường',
  };
}

function stripLeadingIDTokens(afterBegin: string): string {
  const lead = /^(\s*%?\s*)((?:\[[^\]\r\n]*\]\s*)+)/.exec(afterBegin);
  if (!lead) return afterBegin;
  const tokens = Array.from(lead[2].matchAll(/\[([^\]\r\n]*)\]/g));
  const countIDs = tokens.filter((t) => appearsToBeId(t[1])).length;
  if (!countIDs) return afterBegin;
  const kept = tokens.filter((t) => !appearsToBeId(t[1])).map((t) => t[0]);
  const prefix = kept.length && lead[1].includes('%') ? '%' : '';
  return prefix + kept.join('') + afterBegin.slice(lead[0].length);
}

function formatErrorBlock(block: ParsedBlock): string {
  const reason = (block.errorReason || 'ID không hợp lệ').replace(/[\r\n%]/g, ' ');
  return `% LỖI ID: ${reason}\n${block.raw}`;
}

function normalizeChoiceTFCommand(text: string): string {
  if (!text) return '';
  return text.replace(/\\choiceTF(?![A-Za-z@])(?!(?:[ \t\r\n]*)\[)/g, '\\choiceTF[t]');
}

function normalizeChoiceTFInBlocks(text: string): string {
  if (!text) return '';
  const blockRegex = /\\begin\{(ex|bt|vd)\}[\s\S]*?\\end\{\1\}/gi;
  return text.replace(blockRegex, (block) => normalizeChoiceTFCommand(block));
}

function detectBlockType(content: string): BlockType {
  if (!content) return 'Others';
  const solutionMatch = /\\loigiai\s*\{/.exec(content);
  const questionPart = solutionMatch ? content.substring(0, solutionMatch.index) : content;

  if (/\\choiceTF(?![A-Za-z@])/.test(questionPart)) return 'F';
  if (/\\choice(?!TF)(?![A-Za-z@])/.test(questionPart)) return 'C';
  if (/\\shortans(?![A-Za-z@])/.test(questionPart)) return 'T';
  return 'Others';
}

function skipIgnorable(text: string, startIndex: number): number {
  let index = startIndex;
  while (index < text.length) {
    const character = text[index];
    if (/\s/.test(character)) {
      index++;
      continue;
    }
    if (character === '%') {
      while (index < text.length && text[index] !== '\n') {
        index++;
      }
      continue;
    }
    break;
  }
  return index;
}

function findClosingBraceIndex(text: string, openIndex: number): number {
  let balance = 0;
  let inComment = false;
  let isEscaped = false;

  for (let index = openIndex; index < text.length; index++) {
    const character = text[index];
    if (inComment) {
      if (character === '\n') inComment = false;
      continue;
    }
    if (isEscaped) {
      isEscaped = false;
      continue;
    }
    if (character === '\\') {
      isEscaped = true;
      continue;
    }
    if (character === '%') {
      inComment = true;
      continue;
    }
    if (character === '{') {
      balance++;
    } else if (character === '}') {
      balance--;
      if (balance === 0) return index;
    }
  }
  return -1;
}

function getLatexBraceBalance(text: string): number {
  let balance = 0;
  let inComment = false;
  let isEscaped = false;

  for (let index = 0; index < text.length; index++) {
    const character = text[index];
    if (inComment) {
      if (character === '\n') inComment = false;
      continue;
    }
    if (isEscaped) {
      isEscaped = false;
      continue;
    }
    if (character === '\\') {
      isEscaped = true;
      continue;
    }
    if (character === '%') {
      inComment = true;
      continue;
    }
    if (character === '{') balance++;
    else if (character === '}') balance--;
  }
  return balance;
}

function removeTrailingExtraClosingBraces(content: string): string {
  let result = content;
  let balance = getLatexBraceBalance(result);
  let safeLoop = 0;

  while (balance < 0 && safeLoop < 100) {
    const before = result;
    result = result.replace(/[ \t\r\n]*\}[ \t\r\n]*$/g, '\n');
    if (result === before) break;
    balance = getLatexBraceBalance(result);
    safeLoop++;
  }
  return result;
}

function cleanExtraClosingBracesBeforeEnd(text: string, envPattern = 'ex|bt|vd'): string {
  const safePattern = envPattern.includes('|')
    ? envPattern
    : envPattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const blockRegex = new RegExp(
    `(\\\\begin\\{(${safePattern})\\})([\\s\\S]*?)(\\\\end\\{\\2\\})`,
    'gi'
  );
  return text.replace(blockRegex, (_match, beginTag, _envName, innerContent, endTag) => {
    const cleanedInner = removeTrailingExtraClosingBraces(innerContent);
    return beginTag + cleanedInner + endTag;
  });
}

function cleanImminiPlaceholderLineBreaks(text: string): string {
  if (!text) return '';
  let result = text;
  result = result.replace(
    /(___IMMINI_\d+___)[ \t]*\\\\[ \t]*(?=(?:%[^\r\n]*)?(?:\r?\n|$))/g,
    '$1'
  );
  result = result.replace(
    /(___IMMINI_\d+___)[ \t]*\r?\n[ \t]*\\\\[ \t]*(?=(?:%[^\r\n]*)?(?:\r?\n|$))/g,
    '$1\n'
  );
  return result;
}

function maskImmini(text: string): { text: string; placeholders: { key: string; val: string }[] } {
  const placeholders: { key: string; val: string }[] = [];
  let loopCount = 0;

  while (loopCount < 1000) {
    loopCount++;
    const startIndex = text.indexOf('\\immini');
    if (startIndex === -1) break;

    const afterCommand = text.charAt(startIndex + 7);
    if (/[a-zA-Z]/.test(afterCommand)) {
      const safeKey = '___SKIP_IMMINI_FALSE_ALARM___';
      text = text.substring(0, startIndex) + safeKey + text.substring(startIndex + 7);
      continue;
    }

    let cursor = skipIgnorable(text, startIndex + 7);
    if (cursor < text.length && text[cursor] === '[') {
      while (cursor < text.length && text[cursor] !== ']') cursor++;
      if (cursor < text.length) cursor++;
    }

    cursor = skipIgnorable(text, cursor);
    if (cursor < text.length && text[cursor] === '{') {
      const closeIndex = findClosingBraceIndex(text, cursor);
      if (closeIndex === -1) break;
      cursor = closeIndex + 1;
    } else {
      const safeKey = '___SKIP_IMMINI_BAD_FMT___';
      text = text.substring(0, startIndex) + safeKey + text.substring(startIndex + 7);
      continue;
    }

    cursor = skipIgnorable(text, cursor);
    if (cursor < text.length && text[cursor] === '{') {
      const closeIndex = findClosingBraceIndex(text, cursor);
      if (closeIndex === -1) break;
      cursor = closeIndex + 1;
    } else {
      const safeKey = '___SKIP_IMMINI_BAD_FMT___';
      text = text.substring(0, startIndex) + safeKey + text.substring(startIndex + 7);
      continue;
    }

    const fullBlock = text.substring(startIndex, cursor);
    const key = `___IMMINI_${placeholders.length}___`;
    placeholders.push({ key, val: fullBlock });
    text = text.substring(0, startIndex) + key + text.substring(cursor);
  }

  return { text, placeholders };
}

function autoAddLineBreaks(inputText: string): string {
  if (!inputText) return '';
  let text = cleanImminiPlaceholderLineBreaks(inputText);
  text = text.replace(/\\\\{2,}/g, '\\\\');

  const lines = text.split('\n');
  const result: string[] = [];

  const envPattern =
    /(listEX|tikzpicture|minipage|note|nx|center|enumEX|enumEX\*?|itemize|enumerate|itemchoice|multicols|eqnarray\*?|align\*?|equation\*?|cases\*?|aligned\*?|gathered\*?|gather\*?|tabular|array|matrix|pmatrix|bmatrix|vmatrix|Vmatrix)/i;
  const beginRegex = new RegExp(`\\\\begin\\{${envPattern.source}\\}`, 'i');
  const endRegex = new RegExp(`\\\\end\\{${envPattern.source}\\}`, 'i');
  const nextLineBeginRegex = new RegExp(`^\\s*\\\\begin\\{${envPattern.source}\\}`, 'i');
  const displayMathRegex = /^\s*(\$\$|\\\[|%%).+(\$\$|\\\]|%%)\s*$/;

  let lastNonEmptyIndex = -1;
  for (let index = lines.length - 1; index >= 0; index--) {
    if (lines[index].trim().length > 0) {
      lastNonEmptyIndex = index;
      break;
    }
  }

  let listDepth = 0;

  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    const trimmed = line.trimEnd();
    const hasBegin = beginRegex.test(line);
    const hasEnd = endRegex.test(line);
    const isDisplayMath = displayMathRegex.test(trimmed);
    const isImminiPlaceholder = /___IMMINI_\d+___/.test(trimmed);
    const isDirectImminiLine = /^\s*\\immini(?:\s|\[|\{)/.test(trimmed);

    let nextLineIsDisplayMath = false;
    if (index < lines.length - 1) {
      const nextLineTrimmed = lines[index + 1].trimEnd();
      if (displayMathRegex.test(nextLineTrimmed)) {
        nextLineIsDisplayMath = true;
      }
    }

    if (hasBegin) listDepth++;

    let shouldAdd = true;
    let finalLine = trimmed;

    if (trimmed.length === 0) {
      shouldAdd = false;
      finalLine = line;
    } else if (index === lastNonEmptyIndex) {
      shouldAdd = false;
      finalLine = trimmed.replace(/(\s*\\\\)+\s*$/, '');
    } else if (isImminiPlaceholder || isDirectImminiLine) {
      shouldAdd = false;
      finalLine = trimmed.replace(/[ \t]*\\\\[ \t]*(?=(?:%[^\r\n]*)?$)/, '');
    } else if (listDepth > 0) {
      shouldAdd = false;
      finalLine = line;
    } else if (index < lines.length - 1 && nextLineBeginRegex.test(lines[index + 1])) {
      shouldAdd = false;
    } else if (/\\\\\s*$/.test(trimmed)) {
      shouldAdd = false;
    } else if (isDisplayMath) {
      shouldAdd = false;
    } else if (nextLineIsDisplayMath) {
      shouldAdd = false;
    }

    result.push(shouldAdd ? finalLine + ' \\\\' : finalLine);

    if (hasEnd) {
      listDepth--;
      if (listDepth < 0) listDepth = 0;
    }
  }

  return result.join('\n');
}

function autoFormatContent(fullContent: string, type: BlockType): string {
  const loigiaiMatch = fullContent.match(/(\\loigiai\s*\{)/);

  let questionBody = '';
  let solutionContent = '';
  let solutionWrapperStart = '';
  let afterPart = '';
  let hasSolution = false;

  if (loigiaiMatch && loigiaiMatch.index !== undefined) {
    const startIndex = loigiaiMatch.index;
    const openBraceIndex = startIndex + loigiaiMatch[0].length - 1;
    const endIndex = findClosingBraceIndex(fullContent, openBraceIndex);

    if (endIndex !== -1) {
      hasSolution = true;
      questionBody = fullContent.substring(0, startIndex);
      solutionContent = fullContent.substring(openBraceIndex + 1, endIndex);
      solutionWrapperStart = fullContent.substring(startIndex, openBraceIndex + 1);
      afterPart = fullContent.substring(endIndex + 1);
    } else {
      questionBody = fullContent;
    }
  } else {
    questionBody = fullContent;
  }

  if (questionBody.match(/(?:^|\n)\s*a[\)\.]/i) && questionBody.match(/(?:^|\n)\s*b[\)\.]/i)) {
    questionBody = questionBody.replace(/(?:^|\n)(\s*)a[\)\.]/i, '\n$1\\begin{listEX}\n$1\\item ');
    questionBody = questionBody.replace(/(?:^|\n)(\s*)([b-d])[\)\.]/gi, '\n$1\\item ');
    questionBody = questionBody.trimEnd() + '\n\\end{listEX}\n';
  }

  questionBody = questionBody.replace(/\{[A-D]\.\s*/g, '{');
  questionBody = normalizeChoiceTFCommand(questionBody);

  if (!hasSolution) return questionBody;

  if (fullContent.includes('\\choiceTF') || type === 'F') {
    if (!solutionContent.includes('\\begin{itemchoice}')) {
      if (solutionContent.match(/(?:^|\s)a[\)\.]/i)) {
        const tempInner = solutionContent
          .replace(/(?:^|\s|\n)(?:a[\)\.])/i, '\n\\itemch ')
          .replace(/(?:^|\s|\n)(?:[b-d][\)\.])/gi, '\n\\itemch ');
        solutionContent = '\n\\begin{itemchoice}' + tempInner + '\n\\end{itemchoice}\n';
      }
    }
  }

  solutionContent = solutionContent.replace(
    /\\begin\{tikzpicture\}([\s\S]*?)\\end\{tikzpicture\}/gi,
    (match) => match.replace(/\\\\\s*$/gm, '')
  );

  const maskedData = maskImmini(solutionContent);
  let maskedSolution = cleanImminiPlaceholderLineBreaks(maskedData.text);
  maskedSolution = autoAddLineBreaks(maskedSolution);
  maskedSolution = cleanImminiPlaceholderLineBreaks(maskedSolution);

  solutionContent = maskedSolution;
  maskedData.placeholders.forEach((placeholder) => {
    solutionContent = solutionContent.replace(placeholder.key, placeholder.val);
  });

  solutionContent = solutionContent
    .replace(/___SKIP_IMMINI_FALSE_ALARM___/g, '\\immini')
    .replace(/___SKIP_IMMINI_BAD_FMT___/g, '\\immini');

  return questionBody + solutionWrapperStart + solutionContent.trimEnd() + '\n}\n' + afterPart.trim();
}

function isAIHallucination(content: string): boolean {
  const aiMarkers = [
    'dưới đây là',
    'chào bạn',
    'tôi đã sửa',
    'lưu ý rằng',
    'câu hỏi này',
    'đáp án đúng là',
    'here is the',
    'let me know',
    'i hope this helps',
    'the correct answer',
  ];
  const lower = content.toLowerCase();
  if (
    lower.includes('tikzpicture') ||
    lower.includes('tkz-tab') ||
    lower.includes('tabular') ||
    lower.includes('aligned')
  ) {
    return false;
  }
  let hits = 0;
  aiMarkers.forEach((marker) => {
    if (lower.includes(marker)) hits++;
  });
  return hits >= 2 && lower.length < 800;
}

function extractQuestionBeforeLoigiai(str: string): string {
  if (!str) return '';
  const match = /\\loigiai\s*\{/.exec(str);
  return match ? str.substring(0, match.index) : str;
}

function simpleHash(str: string): string {
  if (!str) return '';
  let qPart = extractQuestionBeforeLoigiai(str);
  qPart = qPart.replace(/^\s*(?:%?\s*\[[^\]]*\]\s*)+/, '');
  qPart = qPart.replace(/(^|[^\\])%[^\r\n]*/g, '$1');
  qPart = qPart.replace(/\\choiceTF\s*\[t\]/g, '\\choiceTF');
  return qPart.replace(/\s+/g, '').toLowerCase();
}

function isNearlyIdentical(s1: string, s2: string, threshold = 0.99): boolean {
  if (s1 === s2) return true;
  if (!s1 || !s2) return false;

  const len1 = s1.length;
  const len2 = s2.length;
  const maxLen = Math.max(len1, len2);
  if (maxLen === 0) return true;

  const maxAllowedDist = Math.floor(maxLen * (1 - threshold));
  if (Math.abs(len1 - len2) > maxAllowedDist) return false;
  if (maxAllowedDist === 0) return false;

  let start = 0;
  while (start < len1 && start < len2 && s1[start] === s2[start]) start++;

  let end1 = len1 - 1;
  let end2 = len2 - 1;
  while (end1 >= start && end2 >= start && s1[end1] === s2[end2]) {
    end1--;
    end2--;
  }

  const subLen1 = end1 - start + 1;
  const subLen2 = end2 - start + 1;
  if (subLen1 === 0) return subLen2 <= maxAllowedDist;
  if (subLen2 === 0) return subLen1 <= maxAllowedDist;

  let prevRow = new Int32Array(subLen2 + 1);
  let currRow = new Int32Array(subLen2 + 1);

  for (let j = 0; j <= subLen2; j++) {
    prevRow[j] = j <= maxAllowedDist ? j : maxAllowedDist + 1;
  }

  for (let i = 1; i <= subLen1; i++) {
    currRow[0] = i <= maxAllowedDist ? i : maxAllowedDist + 1;
    const minJ = Math.max(1, i - maxAllowedDist);
    const maxJ = Math.min(subLen2, i + maxAllowedDist);

    if (minJ > 1) currRow[minJ - 1] = maxAllowedDist + 1;

    let rowMin = currRow[0];
    for (let j = minJ; j <= maxJ; j++) {
      const cost = s1[start + i - 1] === s2[start + j - 1] ? 0 : 1;
      const val = Math.min(prevRow[j] + 1, currRow[j - 1] + 1, prevRow[j - 1] + cost);
      currRow[j] = val;
      if (val < rowMin) rowMin = val;
    }

    if (maxJ < subLen2) currRow[maxJ + 1] = maxAllowedDist + 1;
    if (rowMin > maxAllowedDist) return false;

    const temp = prevRow;
    prevRow = currRow;
    currRow = temp;
  }

  return prevRow[subLen2] <= maxAllowedDist;
}

function removeDuplicates<T extends { hash: string; isError?: boolean }>(
  blocks: T[],
  deduplicateEnabled: boolean
): T[] {
  if (!deduplicateEnabled) return blocks;

  const uniqueBlocks: T[] = [];
  const exactSeen = new Set<string>();

  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];
    if (block.isError) {
      uniqueBlocks.push(block);
      continue;
    }
    const h = block.hash || '';
    if (!h) {
      uniqueBlocks.push(block);
      continue;
    }
    if (exactSeen.has(h)) continue;

    let isDuplicate = false;
    for (let j = 0; j < uniqueBlocks.length; j++) {
      if (uniqueBlocks[j].isError) continue;
      const existingHash = uniqueBlocks[j].hash || '';
      if (!existingHash) continue;
      if (isNearlyIdentical(h, existingHash, 0.99)) {
        isDuplicate = true;
        break;
      }
    }

    if (!isDuplicate) {
      exactSeen.add(h);
      uniqueBlocks.push(block);
    }
  }

  return uniqueBlocks;
}

function parseAndFormatBlocks(
  text: string,
  filters: FilterState,
  cleanIdMode = false,
  ignoreIdMode = false,
  targetEnv: TargetEnv = 'ex'
): ParsedBlock[] {
  const regex = /\\begin\{ex\}((?:(?!\\begin\{ex\})[\s\S])*?)\\end\{ex\}/gi;
  const results: ParsedBlock[] = [];
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    try {
      let innerContent = match[1];
      if (isAIHallucination(innerContent)) continue;

      innerContent = normalizeChoiceTFCommand(innerContent);
      innerContent = innerContent.replace(/\\end\{([^\}\r\n]+)\s*\n\s*\}/g, '\\end{$1}');
      innerContent = removeTrailingExtraClosingBraces(innerContent);

      const envsToClose = [
        'listEX',
        'itemize',
        'enumerate',
        'tikzpicture',
        'multicols',
        'itemchoice',
        'cases',
        'aligned',
      ];

      envsToClose.forEach((env) => {
        const beginCount = (innerContent.match(new RegExp(`\\\\begin\\{${env}\\}`, 'gi')) || [])
          .length;
        const endCount = (innerContent.match(new RegExp(`\\\\end\\{${env}\\}`, 'gi')) || []).length;
        if (beginCount > endCount) {
          const missing = beginCount - endCount;
          for (let index = 0; index < missing; index++) {
            innerContent += `\n\\end{${env}}`;
          }
        }
      });

      let braceBalance = getLatexBraceBalance(innerContent);
      if (braceBalance > 0) {
        innerContent += '\n';
        for (let index = 0; index < braceBalance; index++) {
          innerContent += '}\n';
        }
      } else if (braceBalance < 0) {
        innerContent = removeTrailingExtraClosingBraces(innerContent);
        braceBalance = getLatexBraceBalance(innerContent);
        if (braceBalance < 0) continue;
      }

      let isIdError = true;
      let idErrorReason = '';
      const candidate = extractLeadingID(innerContent);
      const idStr = candidate.idStr;
      if (idStr) {
        const check = validateIDCombined(idStr, filters);
        isIdError = !check.valid;
        idErrorReason = check.reason || '';
      } else {
        idErrorReason = candidate.reason || 'Thiếu mã ID';
      }

      if (ignoreIdMode || cleanIdMode) {
        isIdError = false;
        idErrorReason = '';
      }

      const type = detectBlockType(innerContent);
      let formattedInner = autoFormatContent(innerContent, type);
      formattedInner = normalizeChoiceTFCommand(formattedInner);
      formattedInner = removeTrailingExtraClosingBraces(formattedInner);

      const beginEnvironment = /^\s*%\s*\[[^\]]+\]/.test(formattedInner)
        ? `\\begin{${targetEnv}}`
        : `\\begin{${targetEnv}}\n`;

      let rawBlock = beginEnvironment + formattedInner.trim() + `\n\\end{${targetEnv}}`;
      rawBlock = normalizeChoiceTFCommand(rawBlock);

      results.push({
        raw: rawBlock,
        content: formattedInner,
        type,
        idStr,
        hash: simpleHash(formattedInner),
        isError: isIdError,
        errorReason: idErrorReason,
      });
    } catch (error) {
      console.error('Lỗi block:', error);
    }
  }

  return results;
}

function getSubsubHeader(type: BlockType): string {
  if (type === 'C') return '\\subsubsection{Câu trắc nghiệm nhiều phương án lựa chọn}';
  if (type === 'F') return '\\subsubsection{Câu trắc nghiệm đúng sai}';
  if (type === 'T') return '\\subsubsection{Câu trắc nghiệm trả lời ngắn}';
  if (type === 'Others') return '\\subsubsection{Câu tự luận}';
  return '';
}

function buildGroupedSubOutput(
  groups: Record<BlockType, ParsedBlock[]>,
  targetEnv: TargetEnv,
  shouldIncludeSetCounter: boolean
): string {
  const groupOrder: BlockType[] = ['C', 'F', 'T', 'Others'];
  const separator = '%====================================================';
  const chunks: string[] = [];

  groupOrder.forEach((type) => {
    const blocks = groups[type] || [];
    if (blocks.length === 0) return;

    const parts: string[] = [getSubsubHeader(type)];
    if (shouldIncludeSetCounter) {
      parts.push(`\\setcounter{${targetEnv}}{0}`);
    }
    parts.push(blocks.map((block) => block.raw).join('\n\n'));
    chunks.push(parts.join('\n'));
  });

  return chunks.join(`\n\n${separator}\n`);
}

const LatexSorter: React.FC<LatexSorterProps> = ({ initialInput, onClearInitial }) => {
  const [filterEnabled, setFilterEnabled] = useState(true);
  const [selGrade, setSelGrade] = useState('');
  const [selSubject, setSelSubject] = useState('');
  const [selChapter, setSelChapter] = useState('');
  const [selLesson, setSelLesson] = useState('');

  const [inputText, setInputText] = useState('');
  const [outputText, setOutputText] = useState('');
  const [errorText, setErrorText] = useState('');

  const [sortPriority, setSortPriority] = useState<SortMode>('level_type');
  const [deduplicateEnabled, setDeduplicateEnabled] = useState(true);
  const [keepOriginalOrder, setKeepOriginalOrder] = useState(false);
  const [setCounterEnabled, setSetCounterEnabled] = useState(true);
  const [currentTargetEnv, setCurrentTargetEnv] = useState<TargetEnv>('ex');

  const [outBlockCount, setOutBlockCount] = useState(0);
  const [errBlockCount, setErrBlockCount] = useState(0);
  const [statusText, setStatusText] = useState('Hệ thống sẵn sàng');
  const [activeAction, setActiveAction] = useState<ActionKey>(null);

  const [copiedValid, setCopiedValid] = useState(false);
  const [copiedError, setCopiedError] = useState(false);
  const copyTimerValidRef = useRef<number | null>(null);
  const copyTimerErrorRef = useRef<number | null>(null);

  useEffect(() => {
    if (initialInput && initialInput.trim()) {
      setInputText(initialInput);
      const count = (initialInput.match(/\\begin\{(ex|bt|vd)\}/gi) || []).length;
      setStatusText(`Đã nạp ${count} câu hỏi từ Quản lý kho. Nhấn xử lý bên dưới để sắp xếp!`);
      onClearInitial?.();
    }
  }, [initialInput, onClearInitial]);

  useEffect(() => {
    return () => {
      if (copyTimerValidRef.current) window.clearTimeout(copyTimerValidRef.current);
      if (copyTimerErrorRef.current) window.clearTimeout(copyTimerErrorRef.current);
    };
  }, []);

  const inBlockCount = useMemo(() => {
    return (inputText.match(/\\begin\{(ex|bt|vd)\}/gi) || []).length;
  }, [inputText]);

  const gradeKey = GRADE_TO_KEY[selGrade] || '';
  const isTHCS = Boolean(gradeKey && '6789'.includes(gradeKey));

  const subjectOptions = useMemo(() => {
    if (isTHCS) return [];
    const gradeData = gradeKey ? CURRICULUM_DATA[gradeKey] : null;
    return (['D', 'H', 'C'] as const).filter(
      (subj) => !gradeData || Array.isArray(gradeData[subj])
    );
  }, [gradeKey, isTHCS]);

  const chapterOptions = useMemo(() => {
    if (!gradeKey) return [];
    if (!isTHCS && !selSubject) return [];
    return chaptersFor(gradeKey, isTHCS ? '' : selSubject);
  }, [gradeKey, isTHCS, selSubject]);

  const lessonOptions = useMemo(() => {
    if (!gradeKey || !selChapter) return [];
    if (!isTHCS && !selSubject) return [];
    const chapter = chaptersFor(gradeKey, isTHCS ? '' : selSubject).find(
      (item) => String(item.code) === selChapter
    );
    return chapter?.lessons || [];
  }, [gradeKey, isTHCS, selSubject, selChapter]);

  const handleGradeChange = (value: string) => {
    setSelGrade(value);
    setSelSubject('');
    setSelChapter('');
    setSelLesson('');
  };

  const handleSubjectChange = (value: string) => {
    setSelSubject(value);
    setSelChapter('');
    setSelLesson('');
  };

  const handleChapterChange = (value: string) => {
    setSelChapter(value);
    setSelLesson('');
  };

  const handleClearInput = () => {
    setInputText('');
    setOutputText('');
    setErrorText('');
    setOutBlockCount(0);
    setErrBlockCount(0);
    setStatusText('Đã xóa toàn bộ dữ liệu');
  };

  const handleCopyOutput = async (type: 'valid' | 'error') => {
    const content = type === 'valid' ? outputText : errorText;
    if (!content) return;
    try {
      await navigator.clipboard.writeText(content);
    } catch {
      const el = document.createElement('textarea');
      el.value = content;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
    }

    if (type === 'valid') {
      setCopiedValid(true);
      setStatusText('Đã copy kết quả chuẩn!');
      if (copyTimerValidRef.current) window.clearTimeout(copyTimerValidRef.current);
      copyTimerValidRef.current = window.setTimeout(() => setCopiedValid(false), 1800);
    } else {
      setCopiedError(true);
      setStatusText('Đã copy danh sách lỗi!');
      if (copyTimerErrorRef.current) window.clearTimeout(copyTimerErrorRef.current);
      copyTimerErrorRef.current = window.setTimeout(() => setCopiedError(false), 1800);
    }
  };

  const handleToggleDeduplicate = () => {
    const next = !deduplicateEnabled;
    setDeduplicateEnabled(next);
    setStatusText(
      next
        ? 'Đã BẬT lọc câu trùng (99% - 100%): Chỉ giữ lại câu đầu tiên, tự động bỏ các câu trùng phía sau.'
        : 'Đã TẮT lọc câu trùng: Giữ lại toàn bộ các câu kể cả câu giống nhau.'
    );
  };

  const handleToggleKeepOrder = () => {
    const next = !keepOriginalOrder;
    setKeepOriginalOrder(next);
    setStatusText(
      next
        ? 'Có SUB: giữ thứ tự trong từng nhóm. NO SUB: giữ nguyên toàn bộ thứ tự đầu vào.'
        : 'Đã bật lại chế độ sắp xếp theo ID'
    );
  };

  const handleToggleSetCounter = () => {
    const next = !setCounterEnabled;
    setSetCounterEnabled(next);
    setStatusText(
      next
        ? `Đã bật chèn \\setcounter{${currentTargetEnv}}{0}`
        : 'Đã tắt chèn lệnh setcounter'
    );
  };

  const handleSelectEnv = (env: TargetEnv) => {
    setCurrentTargetEnv(env);
    if (setCounterEnabled) {
      setStatusText(`Đang dùng \\setcounter{${env}}{0}`);
    }
  };

  const handleRemoveLoigiai = () => {
    let text = inputText;
    if (!text) {
      setStatusText('Không có dữ liệu!');
      return;
    }

    text = text.replace(
      /^\s*%.*(\(Clone\)|\((NB|TH|VD|VDC|Clone)\s*-\s*Mức).*$/gim,
      ''
    );
    text = text.replace(/^\s*[\r\n]/gm, '');

    let loopCount = 0;
    while (loopCount < 5000) {
      const match = /\\loigiai\s*\{/.exec(text);
      if (!match) break;
      const start = match.index;
      const open = start + match[0].length - 1;
      const end = findClosingBraceIndex(text, open);
      if (end !== -1) {
        text = text.substring(0, start) + text.substring(end + 1);
      } else {
        break;
      }
      loopCount++;
    }

    text = cleanExtraClosingBracesBeforeEnd(text, 'ex|bt|vd');
    text = normalizeChoiceTFInBlocks(text);

    setOutputText(text);
    const count = (text.match(/\\begin\{(ex|bt|vd)\}/gi) || []).length;
    setOutBlockCount(count);
    setStatusText('Đã xóa lời giải và dọn rác.');
  };

  const handleCleanIdProcess = () => {
    const raw = inputText;
    if (!raw.trim()) {
      setStatusText('Vui lòng nhập nội dung!');
      return;
    }

    setActiveAction('cleanId');
    setStatusText('Đang xử lý...');

    window.setTimeout(() => {
      try {
        const targetEnv = currentTargetEnv;
        let text = raw.replace(/\\begin\{(vd|bt|ex)\}/gi, `\\begin{${targetEnv}}`);
        text = text.replace(/\\end\{(vd|bt|ex)\}/gi, `\\end{${targetEnv}}`);

        const regex = new RegExp(`(\\\\begin\\{${targetEnv}\\})([^\\n]*)`, 'gi');
        let result = text.replace(regex, (_match, beginTag: string, afterBegin: string) => {
          let cleaned = stripLeadingIDTokens(afterBegin);
          cleaned = cleaned.replace(/^\s*%\s*$/, '');
          return beginTag + cleaned;
        });

        result = cleanExtraClosingBracesBeforeEnd(result, targetEnv);
        result = normalizeChoiceTFInBlocks(result);

        let removedDupCount = 0;
        if (deduplicateEnabled) {
          const rawBlockRegex = new RegExp(
            `\\\\begin\\{${targetEnv}\\}[\\s\\S]*?\\\\end\\{${targetEnv}\\}`,
            'gi'
          );
          const rawMatches = result.match(rawBlockRegex);
          if (rawMatches && rawMatches.length > 1) {
            const tempBlocks: { raw: string; hash: string }[] = rawMatches.map((b) => {
              const inner = b
                .replace(new RegExp(`^\\\\begin\\{${targetEnv}\\}`, 'i'), '')
                .replace(new RegExp(`\\\\end\\{${targetEnv}\\}$`, 'i'), '');
              return { raw: b, hash: simpleHash(inner) };
            });
            const deduped = removeDuplicates<{ raw: string; hash: string }>(tempBlocks, true);
            removedDupCount = tempBlocks.length - deduped.length;
            result = deduped.map((item) => item.raw).join('\n\n');
          }
        }

        const endRegex = new RegExp(`(\\\\end\\{${targetEnv}\\})\\s*`, 'gi');
        result = result.replace(endRegex, '$1\n\n');

        setOutputText(result.trim());
        setErrorText('');

        const count = (result.match(new RegExp(`\\\\begin\\{${targetEnv}\\}`, 'gi')) || []).length;
        setOutBlockCount(count);
        setErrBlockCount(0);

        const dupMsg =
          deduplicateEnabled && removedDupCount > 0
            ? ` (Đã lọc bỏ ${removedDupCount} câu trùng >=99%)`
            : '';
        setStatusText('Đã xóa ID, giữ nguyên cấu trúc gốc!' + dupMsg);
      } catch (error) {
        console.error(error);
        setStatusText('Lỗi hệ thống!');
      } finally {
        setActiveAction(null);
      }
    }, 120);
  };

  const runProcess = (
    includeHeaders: boolean,
    cleanIdMode = false,
    ignoreIdMode = false,
    forceOriginalOrder = false
  ) => {
    let raw = inputText;
    if (!raw.trim()) {
      setStatusText('Vui lòng nhập nội dung!');
      return;
    }

    const sortMode = sortPriority;
    const targetEnv = currentTargetEnv;
    const preserveOriginalOrder = forceOriginalOrder || keepOriginalOrder;
    const shouldIncludeSetCounter = setCounterEnabled;
    const filters: FilterState = {
      enabled: filterEnabled,
      grade: selGrade,
      subject: selSubject,
      chapter: selChapter,
      lesson: selLesson,
    };

    raw = raw
      .replace(/\\begin\{(vd|bt|ex)\}/gi, '\\begin{ex}')
      .replace(/\\end\{(vd|bt|ex)\}/gi, '\\end{ex}');
    raw = raw.replace(/^\s*%.*(\(Clone\)|\((NB|TH|VD|VDC|Clone)\s*[-–]\s*Mức).*$/gim, '');
    raw = raw.replace(/^\s*[\r\n]/gm, '');
    raw = cleanExtraClosingBracesBeforeEnd(raw, 'ex');
    raw = normalizeChoiceTFInBlocks(raw);

    const isNoSubIgnoreIdMode = !includeHeaders && ignoreIdMode && forceOriginalOrder;

    let actionKey: ActionKey = 'run';
    if (cleanIdMode) actionKey = 'cleanId';
    else if (isNoSubIgnoreIdMode) actionKey = 'noSubIgnoreId';
    else if (ignoreIdMode) actionKey = 'ignoreId';
    else if (includeHeaders) actionKey = 'run';
    else actionKey = 'noSub';

    setActiveAction(actionKey);

    if (includeHeaders) {
      setStatusText(
        preserveOriginalOrder
          ? 'Đang gom 4 nhóm SUB và giữ thứ tự trong từng nhóm...'
          : 'Đang gom 4 nhóm SUB và sắp xếp theo ID...'
      );
    } else if (isNoSubIgnoreIdMode) {
      setStatusText('Đang xử lý NO SUB + BỎ ID + GIỮ THỨ TỰ...');
    } else {
      setStatusText('Đang xử lý...');
    }

    window.setTimeout(() => {
      try {
        const blocks = parseAndFormatBlocks(raw, filters, cleanIdMode, ignoreIdMode, targetEnv);
        const totalBeforeDedup = blocks.length;
        const uniqueBlocks = removeDuplicates(blocks, deduplicateEnabled);
        const removedDupCount = totalBeforeDedup - uniqueBlocks.length;

        const groups: Record<BlockType, ParsedBlock[]> & { ERR: ParsedBlock[] } = {
          C: [],
          F: [],
          T: [],
          Others: [],
          ERR: [],
        };

        uniqueBlocks.forEach((block) => {
          if (block.isError) {
            groups.ERR.push(block);
            return;
          }
          if (block.type === 'C' || block.type === 'F' || block.type === 'T') {
            groups[block.type].push(block);
          } else {
            groups.Others.push(block);
          }
        });

        const sorter = (blockA: ParsedBlock, blockB: ParsedBlock) => {
          const infoA = parseSortInfo(blockA.idStr);
          const infoB = parseSortInfo(blockB.idStr);

          if (infoA.cls !== infoB.cls) return infoA.cls - infoB.cls;
          if (infoA.subjRank !== infoB.subjRank) return infoA.subjRank - infoB.subjRank;
          if (infoA.chapter !== infoB.chapter) return infoA.chapter - infoB.chapter;
          if (infoA.lesson !== infoB.lesson) return infoA.lesson - infoB.lesson;

          if (sortMode === 'type_level') {
            if (infoA.type !== infoB.type) return infoA.type - infoB.type;
            if (infoA.level !== infoB.level) return infoA.level - infoB.level;
          } else {
            if (infoA.level !== infoB.level) return infoA.level - infoB.level;
            if (infoA.type !== infoB.type) return infoA.type - infoB.type;
          }

          return blockA.idStr.localeCompare(blockB.idStr, undefined, {
            numeric: true,
            sensitivity: 'base',
          });
        };

        if (!preserveOriginalOrder) {
          (['C', 'F', 'T', 'Others'] as BlockType[]).forEach((key) => {
            groups[key].sort(sorter);
          });
        }

        let validLatex = '';
        let errorLatex = '';

        const validBlocksInOriginalOrder = uniqueBlocks.filter((block) => !block.isError);
        const errorBlocksInOriginalOrder = uniqueBlocks.filter((block) => block.isError);

        if (cleanIdMode) {
          const allBlocks = preserveOriginalOrder
            ? uniqueBlocks
            : [...groups.C, ...groups.F, ...groups.T, ...groups.Others, ...groups.ERR];
          validLatex = allBlocks.map((block) => block.raw).join('\n\n');
        } else if (includeHeaders) {
          validLatex = buildGroupedSubOutput(groups, targetEnv, shouldIncludeSetCounter);
          errorLatex = errorBlocksInOriginalOrder.map(formatErrorBlock).join('\n\n');
        } else if (preserveOriginalOrder) {
          validLatex = validBlocksInOriginalOrder.map((block) => block.raw).join('\n\n');
          errorLatex = errorBlocksInOriginalOrder.map(formatErrorBlock).join('\n\n');
        } else {
          validLatex = [...groups.C, ...groups.F, ...groups.T, ...groups.Others]
            .map((block) => block.raw)
            .join('\n\n');
          errorLatex = groups.ERR.map(formatErrorBlock).join('\n\n');
        }

        validLatex = normalizeChoiceTFInBlocks(validLatex);
        errorLatex = normalizeChoiceTFInBlocks(errorLatex);

        setOutputText(validLatex.trim());
        setErrorText(errorLatex.trim());

        const validCount =
          groups.C.length + groups.F.length + groups.T.length + groups.Others.length;
        setOutBlockCount(validCount);
        setErrBlockCount(groups.ERR.length);

        const dupReport = deduplicateEnabled
          ? ` (Đã lọc bỏ ${removedDupCount} câu trùng >=99%)`
          : ' (Tắt lọc trùng)';

        if (isNoSubIgnoreIdMode) {
          setStatusText(
            `Hoàn tất! Bỏ qua ID, giữ nguyên thứ tự ${validCount} câu, không chèn subsubsection.${dupReport}`
          );
        } else if (includeHeaders) {
          const counterStatus = shouldIncludeSetCounter
            ? `có \\setcounter{${targetEnv}}{0}`
            : 'không có setcounter';
          setStatusText(
            preserveOriginalOrder
              ? `Hoàn tất! Đã gom 4 nhóm SUB cố định, giữ thứ tự trong từng nhóm (${validCount} câu), ${counterStatus}.${dupReport}`
              : `Hoàn tất! Đã gom 4 nhóm SUB cố định và sắp xếp từng nhóm theo ID (${validCount} câu), ${counterStatus}.${dupReport}`
          );
        } else if (preserveOriginalOrder) {
          setStatusText(
            `Xử lý hoàn tất! Đã giữ nguyên thứ tự ${validCount} câu, không chèn subsubsection.${dupReport}`
          );
        } else {
          setStatusText(`Xử lý hoàn tất! (${validCount} câu hợp lệ)${dupReport}`);
        }
      } catch (error) {
        console.error(error);
        setStatusText('Lỗi hệ thống!');
      } finally {
        setActiveAction(null);
      }
    }, 120);
  };

  return (
    <div className="flex flex-col h-full gap-4 text-slate-100 select-none">
      {/* Top Filter Bar */}
      <div className="flex flex-wrap items-center gap-3.5 bg-[#1e293b] px-5 py-3.5 rounded-2xl border-2 border-slate-700/80 shadow-xl shrink-0">
        <div className="flex items-center gap-3 pr-4 mr-1 border-r-2 border-slate-700 shrink-0">
          <span className="font-bold text-sm text-indigo-400 whitespace-nowrap">Bật lọc:</span>
          <button
            type="button"
            role="switch"
            aria-checked={filterEnabled}
            title="Tắt chỉ bỏ qua bộ lọc đã chọn; mã ID vẫn phải đúng khuôn và có trong cây taxonomy."
            onClick={() => setFilterEnabled((v) => !v)}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors duration-200 ${
              filterEnabled ? 'bg-indigo-400' : 'bg-slate-600'
            }`}
          >
            <span
              className={`inline-block h-[18px] w-[18px] mt-[3px] rounded-full bg-white shadow transition-transform duration-200 ${
                filterEnabled ? 'translate-x-[23px]' : 'translate-x-[3px]'
              }`}
            />
          </button>
        </div>

        <div
          className={`flex flex-1 flex-wrap items-center gap-3.5 transition-opacity duration-200 ${
            filterEnabled ? 'opacity-100' : 'opacity-40 pointer-events-none'
          }`}
        >
          <div className="flex items-center gap-2 flex-1 min-w-[170px]">
            <span className="text-xs font-bold text-slate-400 whitespace-nowrap">🎓 Lớp:</span>
            <select
              value={selGrade}
              onChange={(e) => handleGradeChange(e.target.value)}
              className="flex-1 min-w-0 bg-[#0f172a] border-2 border-slate-700 hover:border-indigo-400 focus:border-indigo-400 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-100 outline-none truncate cursor-pointer"
            >
              <option value="">-- Tất cả --</option>
              <option value="12">Lớp 12 (2)</option>
              <option value="11">Lớp 11 (1)</option>
              <option value="10">Lớp 10 (0)</option>
              <option value="9">Lớp 9</option>
              <option value="8">Lớp 8</option>
              <option value="7">Lớp 7</option>
              <option value="6">Lớp 6</option>
            </select>
          </div>

          <div className="flex items-center gap-2 flex-1 min-w-[190px]">
            <span className="text-xs font-bold text-slate-400 whitespace-nowrap">
              {isTHCS ? '📖 Nhánh: (không áp dụng)' : '📖 Nhánh:'}
            </span>
            <select
              value={selSubject}
              disabled={isTHCS}
              onChange={(e) => handleSubjectChange(e.target.value)}
              className="flex-1 min-w-0 bg-[#0f172a] border-2 border-slate-700 hover:border-indigo-400 focus:border-indigo-400 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-100 outline-none truncate cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <option value="">-- Tất cả --</option>
              {subjectOptions.map((subject) => (
                <option key={subject} value={subject}>
                  {`${SORTER_SUBJECT_MAP[subject]} (${subject})`}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 flex-1 min-w-[190px]">
            <span className="text-xs font-bold text-slate-400 whitespace-nowrap">📚 Chương:</span>
            <select
              value={selChapter}
              onChange={(e) => handleChapterChange(e.target.value)}
              className="flex-1 min-w-0 bg-[#0f172a] border-2 border-slate-700 hover:border-indigo-400 focus:border-indigo-400 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-100 outline-none truncate cursor-pointer"
            >
              <option value="">-- Tất cả --</option>
              {chapterOptions.map((ch) => (
                <option key={ch.code} value={ch.code}>
                  {ch.title}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 flex-1 min-w-[190px]">
            <span className="text-xs font-bold text-slate-400 whitespace-nowrap">📝 Bài:</span>
            <select
              value={selLesson}
              onChange={(e) => setSelLesson(e.target.value)}
              className="flex-1 min-w-0 bg-[#0f172a] border-2 border-slate-700 hover:border-indigo-400 focus:border-indigo-400 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-100 outline-none truncate cursor-pointer"
            >
              <option value="">-- Tất cả --</option>
              {lessonOptions.map((ls) => (
                <option key={ls.code} value={ls.code}>
                  {ls.title}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* 3-Panel Editors */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-3 gap-4 min-h-0">
        {/* Panel 1: Dữ liệu Thô */}
        <div className="bg-[#1e293b] border-2 border-slate-700/90 focus-within:border-indigo-300/70 rounded-[20px] flex flex-col overflow-hidden shadow-2xl min-h-[280px] transition-colors">
          <div className="px-4 py-3 bg-[#334155]/90 border-b-2 border-slate-700 flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 font-bold text-sm uppercase text-slate-100">
              <span className="w-3 h-3 rounded-full bg-pink-400 shrink-0" />
              <span>Dữ liệu Thô</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="px-2.5 py-1 rounded-xl text-xs font-bold bg-[#1e293b] border-2 border-rose-700 text-rose-400">
                {inBlockCount} câu
              </span>
              <button
                type="button"
                onClick={handleClearInput}
                title="Xóa toàn bộ dữ liệu"
                className="p-1.5 rounded-xl bg-[#1e293b] border-2 border-slate-600 text-slate-300 hover:bg-slate-700 hover:text-white transition-all active:scale-95"
              >
                <Trash2 size={14} />
              </button>
            </div>
          </div>
          <div className="flex-1 m-2 bg-[#0f172a] rounded-xl overflow-hidden">
            <textarea
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              spellCheck={false}
              placeholder="Nhập câu hỏi..."
              className="w-full h-full bg-transparent p-3.5 font-mono text-[13px] leading-relaxed text-slate-100 placeholder:text-slate-500 placeholder:italic outline-none resize-none select-text custom-scrollbar"
            />
          </div>
        </div>

        {/* Panel 2: Đã Chuẩn Hóa */}
        <div className="bg-[#1e293b] border-2 border-slate-700/90 focus-within:border-indigo-300/70 rounded-[20px] flex flex-col overflow-hidden shadow-2xl min-h-[280px] transition-colors">
          <div className="px-4 py-3 bg-[#334155]/90 border-b-2 border-slate-700 flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 font-bold text-sm uppercase text-slate-100">
              <span className="w-3 h-3 rounded-full bg-emerald-400 shrink-0" />
              <span>Đã Chuẩn Hóa</span>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <select
                value={sortPriority}
                disabled={keepOriginalOrder}
                onChange={(e) => setSortPriority(e.target.value as SortMode)}
                className="bg-[#1e293b] border-2 border-slate-600 hover:border-indigo-400 rounded-xl px-2 py-1 text-[11px] font-bold text-slate-100 outline-none cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed max-w-[125px]"
              >
                <option value="level_type">Bài ➔ Mức ➔ Dạng</option>
                <option value="type_level">Bài ➔ Dạng ➔ Mức</option>
              </select>

              <button
                type="button"
                onClick={handleToggleDeduplicate}
                aria-pressed={deduplicateEnabled}
                title="Bật/Tắt tự động loại bỏ các câu trùng lặp từ 99% - 100% (chỉ giữ lại câu đầu tiên)"
                className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border-2 transition-all flex items-center gap-1 ${
                  deduplicateEnabled
                    ? 'text-sky-400 border-sky-400 bg-sky-400/15 hover:bg-sky-400/25'
                    : 'text-slate-400 border-slate-600 bg-[#1e293b] hover:bg-slate-700'
                }`}
              >
                <span>{deduplicateEnabled ? '🧬' : '🔓'}</span>
                <span>{deduplicateEnabled ? 'LỌC TRÙNG: BẬT' : 'LỌC TRÙNG: TẮT'}</span>
              </button>

              <button
                type="button"
                onClick={handleToggleKeepOrder}
                aria-pressed={keepOriginalOrder}
                title="Có SUB: giữ thứ tự gốc bên trong từng nhóm. NO SUB: giữ nguyên toàn bộ thứ tự đầu vào."
                className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border-2 transition-all flex items-center gap-1 ${
                  keepOriginalOrder
                    ? 'text-amber-400 border-amber-400 bg-amber-400/15 hover:bg-amber-400/25'
                    : 'text-slate-400 border-slate-600 bg-[#1e293b] hover:bg-slate-700'
                }`}
              >
                <span>{keepOriginalOrder ? '🔒' : '↕'}</span>
                <span>{keepOriginalOrder ? 'GIỮ THỨ TỰ: BẬT' : 'GIỮ THỨ TỰ: TẮT'}</span>
              </button>

              <button
                type="button"
                onClick={handleToggleSetCounter}
                aria-pressed={setCounterEnabled}
                title="Bật hoặc tắt lệnh setcounter khi dùng SẮP XẾP & FORMAT"
                className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border-2 transition-all flex items-center gap-1 ${
                  setCounterEnabled
                    ? 'text-emerald-400 border-emerald-400 bg-emerald-400/15 hover:bg-emerald-400/25'
                    : 'text-slate-400 border-slate-600 bg-[#1e293b] hover:bg-slate-700'
                }`}
              >
                <span>{setCounterEnabled ? '🔢' : '🚫'}</span>
                <span>{setCounterEnabled ? 'SETCOUNTER: BẬT' : 'SETCOUNTER: TẮT'}</span>
              </button>

              <span className="px-2.5 py-1 rounded-xl text-xs font-bold bg-[#1e293b] border-2 border-emerald-600 text-emerald-400">
                {outBlockCount} câu
              </span>

              <button
                type="button"
                onClick={() => handleCopyOutput('valid')}
                title="Copy kết quả chuẩn"
                className={`p-1.5 rounded-xl border-2 transition-all active:scale-95 ${
                  copiedValid
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                    : 'bg-[#1e293b] border-blue-600 text-blue-400 hover:bg-slate-700'
                }`}
              >
                {copiedValid ? <Check size={14} /> : <Copy size={14} />}
              </button>
            </div>
          </div>
          <div className="flex-1 m-2 bg-[#0f172a] rounded-xl overflow-hidden">
            <textarea
              value={outputText}
              onChange={(e) => setOutputText(e.target.value)}
              spellCheck={false}
              placeholder="// Các câu ID hợp lệ sẽ xuất hiện ở đây."
              className="w-full h-full bg-transparent p-3.5 font-mono text-[13px] leading-relaxed text-slate-100 placeholder:text-slate-500 placeholder:italic outline-none resize-none select-text custom-scrollbar"
            />
          </div>
        </div>

        {/* Panel 3: Dữ liệu Lỗi ID */}
        <div className="bg-[#1e293b] border-2 border-slate-700/90 focus-within:border-rose-400/80 rounded-[20px] flex flex-col overflow-hidden shadow-2xl min-h-[280px] transition-colors">
          <div className="px-4 py-3 bg-[#334155]/90 border-b-2 border-slate-700 flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 font-bold text-sm uppercase text-rose-400">
              <span className="w-3 h-3 rounded-full bg-red-500 shrink-0" />
              <span>Dữ liệu Lỗi ID</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="px-2.5 py-1 rounded-xl text-xs font-bold bg-[#1e293b] border-2 border-slate-600 text-rose-400">
                {errBlockCount} câu
              </span>
              <button
                type="button"
                onClick={() => handleCopyOutput('error')}
                title="Copy danh sách lỗi ID"
                className={`p-1.5 rounded-xl border-2 transition-all active:scale-95 ${
                  copiedError
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                    : 'bg-[#1e293b] border-slate-600 text-rose-400 hover:bg-slate-700'
                }`}
              >
                {copiedError ? <Check size={14} /> : <Copy size={14} />}
              </button>
            </div>
          </div>
          <div className="flex-1 m-2 bg-[#0f172a] rounded-xl overflow-hidden">
            <textarea
              value={errorText}
              onChange={(e) => setErrorText(e.target.value)}
              spellCheck={false}
              placeholder="// Câu sai khuôn, không có trong taxonomy hoặc không khớp bộ lọc sẽ hiển thị tại đây."
              className="w-full h-full bg-transparent p-3.5 font-mono text-[13px] leading-relaxed text-slate-100 placeholder:text-slate-500 placeholder:italic outline-none resize-none select-text custom-scrollbar"
            />
          </div>
        </div>
      </div>

      {/* Footer Action Bar */}
      <div className="bg-[#1e293b] border-2 border-slate-700/80 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-xl shrink-0">
        <div className="flex items-center gap-2.5 text-xs font-semibold text-slate-400 min-w-[200px] flex-1">
          <span className="w-3 h-3 rounded-full bg-emerald-500 shadow-[0_0_8px_#22c55e] shrink-0" />
          <span className="truncate" title={statusText}>
            {statusText}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Env Switcher */}
          <div
            className="flex items-center bg-[#0f172a] border-2 border-slate-700 rounded-xl p-1 gap-1 h-[42px]"
            title="Chọn thẻ xuất đầu ra"
          >
            {(['ex', 'bt', 'vd'] as TargetEnv[]).map((env) => (
              <button
                key={env}
                type="button"
                onClick={() => handleSelectEnv(env)}
                className={`px-3.5 h-full rounded-lg text-xs font-extrabold uppercase transition-all ${
                  currentTargetEnv === env
                    ? 'bg-indigo-500 text-white shadow-md shadow-indigo-500/30'
                    : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                }`}
              >
                {env}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={activeAction !== null}
            onClick={handleRemoveLoigiai}
            className="h-[42px] px-4 rounded-xl text-xs font-extrabold text-white bg-gradient-to-br from-orange-400 to-orange-600 shadow-lg shadow-orange-600/25 hover:-translate-y-0.5 active:translate-y-0 transition-all flex items-center gap-1.5 whitespace-nowrap disabled:opacity-70"
          >
            <span>❌ XÓA LG</span>
          </button>

          <button
            type="button"
            disabled={activeAction !== null}
            onClick={handleCleanIdProcess}
            title="Dọn sạch ID cũ và mới"
            className="h-[42px] px-4 rounded-xl text-xs font-extrabold text-white bg-gradient-to-br from-rose-500 to-rose-600 shadow-lg shadow-rose-600/25 hover:-translate-y-0.5 active:translate-y-0 transition-all flex items-center gap-1.5 whitespace-nowrap disabled:opacity-70"
          >
            {activeAction === 'cleanId' && <Loader2 size={14} className="animate-spin" />}
            <span>🧹 XÓA ID</span>
          </button>

          <button
            type="button"
            disabled={activeAction !== null}
            onClick={() => runProcess(true, false, true)}
            title="Bỏ qua ID, sắp xếp tất cả các câu vào Đã Chuẩn Hóa"
            className="h-[42px] px-4 rounded-xl text-xs font-extrabold text-white bg-gradient-to-br from-emerald-500 to-emerald-600 shadow-lg shadow-emerald-600/25 hover:-translate-y-0.5 active:translate-y-0 transition-all flex items-center gap-1.5 whitespace-nowrap disabled:opacity-70"
          >
            {activeAction === 'ignoreId' && <Loader2 size={14} className="animate-spin" />}
            <span>✅ BỎ QUA ID</span>
          </button>

          <button
            type="button"
            disabled={activeAction !== null}
            onClick={() => runProcess(false, false, false)}
            title="Sắp xếp bình thường nhưng không chèn subsubsection"
            className="h-[42px] px-4 rounded-xl text-xs font-extrabold text-white bg-gradient-to-br from-purple-500 to-purple-600 shadow-lg shadow-purple-600/25 hover:-translate-y-0.5 active:translate-y-0 transition-all flex items-center gap-1.5 whitespace-nowrap disabled:opacity-70"
          >
            {activeAction === 'noSub' && <Loader2 size={14} className="animate-spin" />}
            <span>📑 SẮP XẾP (NO SUB)</span>
          </button>

          <button
            type="button"
            disabled={activeAction !== null}
            onClick={() => runProcess(false, false, true, true)}
            title="Không chèn subsubsection, bỏ qua kiểm tra ID và luôn giữ nguyên thứ tự câu đầu vào"
            className="h-[42px] px-4 rounded-xl text-xs font-extrabold text-white bg-gradient-to-br from-cyan-500 to-cyan-600 shadow-lg shadow-cyan-600/25 hover:-translate-y-0.5 active:translate-y-0 transition-all flex items-center gap-1.5 whitespace-nowrap disabled:opacity-70"
          >
            {activeAction === 'noSubIgnoreId' && <Loader2 size={14} className="animate-spin" />}
            <span>📑 SẮP XẾP (NO SUB) BỎ ID</span>
          </button>

          <button
            type="button"
            disabled={activeAction !== null}
            onClick={() => runProcess(true, false, false)}
            title="Chèn 4 nhóm SUB cố định"
            className="h-[42px] px-4 rounded-xl text-xs font-extrabold text-white bg-gradient-to-br from-indigo-400 to-indigo-600 shadow-lg shadow-indigo-600/25 hover:-translate-y-0.5 active:translate-y-0 transition-all flex items-center gap-1.5 whitespace-nowrap disabled:opacity-70"
          >
            {activeAction === 'run' && <Loader2 size={14} className="animate-spin" />}
            <span>⚡ SẮP XẾP & FORMAT</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default LatexSorter;
