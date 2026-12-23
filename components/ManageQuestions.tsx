import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Question, QuestionType, LevelCode, SubjectCode } from '../types';
import { 
  Search, Trash2, CheckSquare, XSquare, 
  Dices, LayoutGrid, ArrowDownToLine, 
  RotateCcw, Code, 
  FileText, Database, Square, X, PlusCircle, Trash, Copy, AlertTriangle, ExternalLink,
  Hash, ChevronRight, CheckSquare as CheckIcon, Eraser, Plus, ListFilter, Save,
  PlusSquare, Play, CheckCircle, Filter, ChevronUp, ChevronDown, Copy as CopyIcon, Loader2,
  ScanSearch, ShieldCheck, Zap, Wand2, Target, FileUp, Upload, Check, ArrowUpDown
} from 'lucide-react';
import { LEVEL_MAP, GRADE_MAP, SUBJECT_MAP, CURRICULUM_DATA, GRADE_TO_CODE } from '../constants';
import { parseLatex, validateQuestionWithFilters, ID_REGEX, parseId, getCurriculumChapters, getAvailableSubjects, isGradeTHCS } from '../utils';

// --- QUICK LOAD MODAL ---
const QuickLoadModal = ({
  onClose,
  onLoaded,
  onNotify,
}: {
  onClose: () => void;
  onLoaded: (qs: Question[]) => void;
  onNotify?: (msg: string, tone?: 'success' | 'error') => void;
}) => {
  const [input, setInput] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleProcess = () => {
    if (!input.trim()) return;
    const parsed = parseLatex(input);
    if (parsed.length > 0) {
      onLoaded(parsed);
      onNotify?.(`Đã nạp ${parsed.length} câu hỏi vào kho`, 'success');
      onClose();
    } else {
      setErrorMsg('Không tìm thấy mã câu hỏi hợp lệ trong văn bản.');
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsProcessing(true);
    setErrorMsg('');
    let allParsedQuestions: Question[] = [];
    let filesProcessed = 0;

    const readFile = (file: File): Promise<string> => {
      return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = (event) => resolve(event.target?.result as string);
        reader.readAsText(file);
      });
    };

    try {
      for (let i = 0; i < files.length; i++) {
        const text = await readFile(files[i]);
        const parsed = parseLatex(text);
        allParsedQuestions = [...allParsedQuestions, ...parsed];
        filesProcessed++;
      }

      if (allParsedQuestions.length > 0) {
        onLoaded(allParsedQuestions);
        onNotify?.(`Đã nạp ${allParsedQuestions.length} câu từ ${filesProcessed} tệp`, 'success');
        onClose();
      } else {
        setErrorMsg('Không tìm thấy mã câu hỏi hợp lệ trong các tệp đã chọn.');
      }
    } catch (error) {
      setErrorMsg('Có lỗi xảy ra trong quá trình đọc file.');
      console.error(error);
    } finally {
      setIsProcessing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="fixed inset-0 z-[1100] flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-in fade-in duration-200">
      <div className="bg-[#1e293b] border border-slate-700 w-full max-w-2xl rounded-[32px] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="p-6 border-b border-slate-700 flex justify-between items-center bg-slate-800/50">
          <h3 className="text-sm font-black uppercase text-white tracking-widest flex items-center gap-2">
            <FileUp size={20} className="text-blue-400" /> Nạp câu hỏi nhanh (LaTeX)
          </h3>
          <button onClick={onClose} className="text-slate-500 hover:text-white p-2 hover:bg-slate-700 rounded-full transition-all"><X size={20}/></button>
        </div>
        <div className="p-6 space-y-4 flex-1 flex flex-col min-h-0">
          <p className="text-xs text-slate-400 italic">Dán mã LaTeX trực tiếp hoặc chọn nhiều tệp tin từ máy tính:</p>
          {errorMsg && (
            <div className="px-3.5 py-2 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-semibold">
              {errorMsg}
            </div>
          )}
          <textarea 
            value={input}
            onChange={(e) => { setInput(e.target.value); if (errorMsg) setErrorMsg(''); }}
            className="flex-1 w-full bg-slate-900/50 border border-slate-700 rounded-2xl p-4 font-mono text-sm text-blue-200 outline-none focus:border-blue-500/50 transition-all resize-none custom-scrollbar min-h-[300px]"
            placeholder="\begin{ex}... \end{ex}"
          />
          <div className="flex gap-4">
             <input type="file" accept="*" multiple className="hidden" ref={fileInputRef} onChange={handleFileUpload} />
             <button 
                disabled={isProcessing}
                onClick={() => fileInputRef.current?.click()} 
                className="flex items-center gap-2 px-6 py-3 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-2xl text-[11px] font-black uppercase tracking-widest transition-all border border-slate-700 disabled:opacity-50"
             >
               {isProcessing ? <Loader2 size={18} className="animate-spin" /> : <Upload size={18} />} 
               Chọn tệp tin
             </button>
             <button 
                disabled={isProcessing || !input.trim()}
                onClick={handleProcess} 
                className="flex-1 flex items-center justify-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-2xl text-[11px] font-black uppercase tracking-widest shadow-xl shadow-blue-900/20 transition-all active:scale-95 disabled:opacity-50"
             >
               <FileUp size={18} /> Nạp dữ liệu văn bản
             </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// --- DUPLICATE SETTINGS MODAL ---
const DuplicateSettingsModal = ({ onClose, onStart }: { onClose: () => void, onStart: (threshold: number) => void }) => {
  return (
    <div className="fixed inset-0 z-[1100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="bg-[#1e293b] border border-slate-700 w-full max-w-md rounded-[32px] shadow-2xl overflow-hidden animate-in zoom-in duration-200">
        <div className="p-6 border-b border-slate-700 flex justify-between items-center">
          <h3 className="text-sm font-black uppercase text-white tracking-widest flex items-center gap-2">
            <Eraser size={20} className="text-amber-400" /> Thiết lập lọc trùng
          </h3>
          <button onClick={onClose} className="text-slate-500 hover:text-white"><X size={20}/></button>
        </div>
        <div className="p-6 space-y-4">
          <p className="text-xs text-slate-400 italic">Chọn mức độ nhạy để hệ thống quét các nội dung tương tự nhau trong kho dữ liệu:</p>
          <button onClick={() => onStart(1.0)} className="w-full p-4 bg-slate-900/50 hover:bg-emerald-500/10 border border-slate-700 hover:border-emerald-500/50 rounded-2xl flex items-center gap-4 transition-all group">
            <div className="p-3 bg-emerald-500/20 rounded-xl text-emerald-400 group-hover:scale-110 transition-transform"><ShieldCheck size={24}/></div>
            <div className="text-left">
              <div className="text-sm font-black text-white">Mức 1: Tuyệt đối (100%)</div>
              <div className="text-[10px] text-slate-500">Chỉ tìm các câu giống hệt từng ký tự</div>
            </div>
          </button>
          <button onClick={() => onStart(0.99)} className="w-full p-4 bg-slate-900/50 hover:bg-amber-500/10 border border-slate-700 hover:border-amber-500/50 rounded-2xl flex items-center gap-4 transition-all group">
            <div className="p-3 bg-amber-500/20 rounded-xl text-amber-400 group-hover:scale-110 transition-transform"><ScanSearch size={24}/></div>
            <div className="text-left">
              <div className="text-sm font-black text-white">Mức 2: Rất cao (99%)</div>
              <div className="text-[10px] text-slate-500">Bỏ qua sai khác nhỏ về dấu câu, khoảng trắng</div>
            </div>
          </button>
          <button onClick={() => onStart(0.97)} className="w-full p-4 bg-slate-900/50 hover:bg-rose-500/10 border border-slate-700 hover:border-rose-500/50 rounded-2xl flex items-center gap-4 transition-all group">
            <div className="p-3 bg-rose-500/20 rounded-xl text-rose-400 group-hover:scale-110 transition-transform"><Zap size={24}/></div>
            <div className="text-left">
              <div className="text-sm font-black text-white">Mức 3: Cao (97%)</div>
              <div className="text-[10px] text-slate-500">Tìm các câu có cấu trúc/số liệu tương đồng</div>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
};

const normalizeLevel = (lv?: string): LevelCode | '' => {
  if (!lv) return '';
  if (lv === '1' || lv === 'N') return 'N';
  if (lv === '2' || lv === 'H') return 'H';
  if (lv === '3' || lv === 'V') return 'V';
  if (lv === '4' || lv === 'C') return 'C';
  return '';
};

// Thứ tự ưu tiên lấy mức độ: chính mức yêu cầu -> lùi về mức liền kề trước nó -> nếu hết mới mở rộng sang mức kế tiếp
const LEVEL_FALLBACK_ORDER: Record<LevelCode, LevelCode[]> = {
  'C': ['C', 'V', 'H', 'N'],
  'V': ['V', 'H', 'N', 'C'],
  'H': ['H', 'N', 'V', 'C'],
  'N': ['N', 'H', 'V', 'C']
};

const TYPE_DEFAULT_WEIGHTS: Record<QuestionType, number> = {
  C: 0.45,
  F: 0.20,
  S: 0.20,
  T: 0.15
};

const RANGE_PRESETS = [
  { label: 'Cơ bản', min: 15, max: 20 },
  { label: 'Vừa vặn', min: 25, max: 30 },
  { label: 'Chuyên đề', min: 35, max: 45 },
  { label: 'Luyện tập sâu', min: 45, max: 60 },
  { label: 'Tổng ôn chọn lọc', min: 60, max: 80 }
] as const;

// Phân bổ tỉ lệ 4:3:2:1 (NB 40% - TH 30% - VD 20% - VDC 10%) chính xác theo phần dư lớn nhất
const computeLevelTargets4321 = (total: number): Record<LevelCode, number> => {
  const result: Record<LevelCode, number> = { N: 0, H: 0, V: 0, C: 0 };
  if (total <= 0) return result;
  const weights: Array<{ lv: LevelCode; w: number; order: number }> = [
    { lv: 'N', w: 0.4, order: 0 },
    { lv: 'H', w: 0.3, order: 1 },
    { lv: 'V', w: 0.2, order: 2 },
    { lv: 'C', w: 0.1, order: 3 }
  ];
  const parts = weights.map(({ lv, w, order }) => {
    const exact = total * w;
    const base = Math.floor(exact);
    return { lv, base, frac: exact - base, order };
  });
  let rem = total - parts.reduce((s, p) => s + p.base, 0);
  parts.forEach(p => { result[p.lv] = p.base; });
  parts
    .slice()
    .sort((a, b) => (b.frac !== a.frac ? b.frac - a.frac : a.order - b.order))
    .forEach(p => {
      if (rem > 0) {
        result[p.lv] += 1;
        rem -= 1;
      }
    });
  return result;
};

const formatLevelRange = (lo: number, hi: number): string => (lo === hi ? `${lo}` : `${lo}–${hi}`);

const distributeTotalAcrossTypes = (
  total: number,
  activeTypes: QuestionType[],
  bankCounts: Record<QuestionType, number>,
  respectBankCap: boolean
): Record<QuestionType, number> => {
  const result: Record<QuestionType, number> = { C: 0, F: 0, S: 0, T: 0 };
  if (total <= 0 || activeTypes.length === 0) return result;

  const totalBankAvailable = activeTypes.reduce((sum, t) => sum + (bankCounts[t] || 0), 0);
  const useCap = respectBankCap && totalBankAvailable > 0;
  let remaining = useCap ? Math.min(total, totalBankAvailable) : total;

  let eligible = activeTypes.filter(t => !useCap || (bankCounts[t] || 0) > 0);
  if (eligible.length === 0) return result;

  // Phân bổ theo trọng số chuẩn đề Toán, nếu loại nào chạm trần kho sẽ tự động chia lại phần dư cho các loại còn chỗ
  while (remaining > 0 && eligible.length > 0) {
    const weightSum = eligible.reduce((sum, t) => sum + (TYPE_DEFAULT_WEIGHTS[t] || 0.25), 0);
    const quotas = eligible.map(t => {
      const exact = (remaining * (TYPE_DEFAULT_WEIGHTS[t] || 0.25)) / weightSum;
      const base = Math.floor(exact);
      return { type: t, base, frac: exact - base };
    });

    let assignedInPass = 0;
    const leftoverForFrac = remaining - quotas.reduce((s, q) => s + q.base, 0);
    quotas.sort((a, b) => b.frac - a.frac);
    quotas.forEach((q, idx) => {
      const want = q.base + (idx < leftoverForFrac ? 1 : 0);
      const cap = useCap ? Math.max(0, (bankCounts[q.type] || 0) - result[q.type]) : want;
      const add = Math.min(want, cap);
      result[q.type] += add;
      assignedInPass += add;
    });

    remaining -= assignedInPass;
    if (assignedInPass === 0) break;
    eligible = eligible.filter(t => !useCap || result[t] < (bankCounts[t] || 0));
  }

  return result;
};

const compareFormCodes = (a: string, b: string): number => {
  const numA = parseInt(a.replace(/^\D+/, ''), 10);
  const numB = parseInt(b.replace(/^\D+/, ''), 10);
  if (!isNaN(numA) && !isNaN(numB) && numA !== numB) return numA - numB;
  return a.localeCompare(b, 'vi', { numeric: true });
};

const getFormBucketKey = (q: Question): string =>
  `${q.meta.grade || ''}|${q.meta.subject || ''}|${q.meta.chapter || ''}|${q.meta.lesson || ''}|${q.meta.form || '1'}`;

const compareBucketKeys = (a: string, b: string): number => {
  const pa = a.split('|');
  const pb = b.split('|');
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const cmp = compareFormCodes(pa[i] || '', pb[i] || '');
    if (cmp !== 0) return cmp;
  }
  return 0;
};

const LEVEL_SORT_ORDER: Record<string, number> = { N: 0, H: 1, V: 2, C: 3 };

// Sắp xếp danh sách câu đã bốc theo đúng vòng lặp tuần tự: Dạng 1 -> Dạng 2 -> Dạng 3 -> quay lại Dạng 1 -> 2 -> 3...
const interleaveByFormSequential = (picked: Question[]): Question[] => {
  if (picked.length <= 1) return picked;
  const groups: Record<string, Question[]> = {};
  picked.forEach(q => {
    const f = getFormBucketKey(q);
    if (!groups[f]) groups[f] = [];
    groups[f].push(q);
  });

  const sortedForms = Object.keys(groups).sort(compareBucketKeys);
  sortedForms.forEach(f => {
    groups[f].sort((a, b) => {
      const la = LEVEL_SORT_ORDER[normalizeLevel(a.level)] ?? 99;
      const lb = LEVEL_SORT_ORDER[normalizeLevel(b.level)] ?? 99;
      return la - lb;
    });
  });

  const result: Question[] = [];
  let hasMore = true;
  while (hasMore) {
    hasMore = false;
    for (const f of sortedForms) {
      if (groups[f].length > 0) {
        result.push(groups[f].shift()!);
        hasMore = true;
      }
    }
  }
  return result;
};

const pickFromPoolRoundRobin = (
  pool: Question[],
  count: number,
  usedUids: Set<string>,
  formPickCounts: Record<string, number>
): Question[] => {
  if (count <= 0 || pool.length === 0) return [];
  const candidates = pool.filter(q => !usedUids.has(q.uid));
  if (candidates.length === 0) return [];

  const formGroups: Record<string, Question[]> = {};
  candidates.forEach(q => {
    const f = getFormBucketKey(q);
    if (!formGroups[f]) formGroups[f] = [];
    formGroups[f].push(q);
  });

  const sortedForms = Object.keys(formGroups).sort(compareBucketKeys);

  // Xáo trộn câu hỏi bên trong từng dạng để mỗi lần bốc không bị lặp đề
  sortedForms.forEach(f => {
    formGroups[f].sort(() => Math.random() - 0.5);
  });

  const pickedList: Question[] = [];
  while (pickedList.length < count) {
    const nonEmptyForms = sortedForms.filter(f => formGroups[f].length > 0);
    if (nonEmptyForms.length === 0) break;

    // Bốc tuần tự đúng thứ tự Dạng 1 -> Dạng 2 -> Dạng 3 -> quay lại Dạng 1 (ưu tiên dạng đang có số câu ít nhất)
    const minCount = Math.min(...nonEmptyForms.map(f => formPickCounts[f] || 0));
    const chosenForm = nonEmptyForms.find(f => (formPickCounts[f] || 0) === minCount)!;

    const nextQ = formGroups[chosenForm].pop();
    if (nextQ && !usedUids.has(nextQ.uid)) {
      usedUids.add(nextQ.uid);
      formPickCounts[chosenForm] = (formPickCounts[chosenForm] || 0) + 1;
      pickedList.push(nextQ);
    }
  }

  return pickedList;
};

// --- MATRIX ROW ---
const MatrixRow = ({ data, allQuestions, onUpdate, onRemove }: any) => {
  const isTHCS = isGradeTHCS(data.grade);
  const chapters = useMemo(() => {
    if (data.grade === 'ALL') return [];
    if (isTHCS) return getCurriculumChapters(data.grade);
    if (data.subject === 'ALL') return [];
    return getCurriculumChapters(data.grade, data.subject);
  }, [data.grade, data.subject, isTHCS]);

  const currentChapter = useMemo(() => chapters.find(c => c.code === data.chapter), [chapters, data.chapter]);
  const lessons = useMemo(() => currentChapter?.lessons || [], [currentChapter]);
  const currentLesson = useMemo(() => lessons.find(l => l.code === data.lesson), [lessons, data.lesson]);
  const forms = useMemo(() => currentLesson?.types || [], [currentLesson]);

  const scopePool = useMemo(() => {
    return allQuestions.filter((q: Question) => {
      const qGrade = q.meta.grade === '0' ? '10' : q.meta.grade === '1' ? '11' : q.meta.grade === '2' ? '12' : q.meta.grade;
      const isQTHCS = isGradeTHCS(qGrade);
      if (data.grade !== 'ALL' && qGrade !== data.grade) return false;
      if (data.subject !== 'ALL' && !isQTHCS && q.meta.subject !== data.subject) return false;
      if (data.chapter !== 'ALL' && q.meta.chapter !== data.chapter) return false;
      if (data.lesson !== 'ALL' && q.meta.lesson !== data.lesson) return false;
      if (data.form !== 'ALL' && q.meta.form !== data.form) return false;
      if (data.type !== 'ALL' && q.type !== data.type) return false;
      return true;
    });
  }, [allQuestions, data]);

  const availablePool = useMemo(() => {
    if (data.level === 'ALL') return scopePool;
    return scopePool.filter((q: Question) => normalizeLevel(q.level) === data.level);
  }, [scopePool, data.level]);

  const maxAllowed = data.level === 'ALL' ? availablePool.length : scopePool.length;

  const selectStyle = "w-full h-10 bg-slate-900/80 border border-slate-700/50 rounded-xl px-2 text-[11px] font-bold outline-none text-white focus:border-indigo-500/50 transition-all appearance-none cursor-pointer";
  const availSubs = useMemo(() => getAvailableSubjects(data.grade), [data.grade]);
  
  return (
    <tr className="border-b border-slate-800/30 hover:bg-white/5 transition-colors">
      <td className="p-2">
        <select value={data.grade} onChange={e => onUpdate(data.id, { grade: e.target.value, subject: 'ALL', chapter: 'ALL', lesson: 'ALL', form: 'ALL' })} className={selectStyle}>
          <option value="ALL">Lớp</option>
          {Object.entries(GRADE_MAP).map(([k, v]) => <option key={k} value={k === '0' ? '10' : k === '1' ? '11' : k === '2' ? '12' : k}>{v}</option>)}
        </select>
      </td>
      <td className="p-2">
        {isTHCS ? (
          <div className="w-full h-10 bg-slate-900/40 border border-slate-700/30 rounded-xl px-2 flex items-center text-[10px] font-bold text-slate-500">
            THCS
          </div>
        ) : (
          <select value={data.subject} onChange={e => onUpdate(data.id, { subject: e.target.value, chapter: 'ALL', lesson: 'ALL', form: 'ALL' })} className={selectStyle}>
            <option value="ALL">Môn</option>
            {availSubs.map(s => <option key={s.code} value={s.code}>{s.title}</option>)}
          </select>
        )}
      </td>
      <td className="p-2 min-w-[180px]">
        <select value={data.chapter} onChange={e => onUpdate(data.id, { chapter: e.target.value, lesson: 'ALL', form: 'ALL' })} className={selectStyle}>
          <option value="ALL">Chương</option>
          {chapters.map(c => <option key={c.code} value={c.code}>{c.title}</option>)}
        </select>
      </td>
      <td className="p-2 min-w-[180px]">
        <select value={data.lesson} onChange={e => onUpdate(data.id, { lesson: e.target.value, form: 'ALL' })} className={selectStyle}>
          <option value="ALL">Bài</option>
          {lessons.map(l => <option key={l.code} value={l.code}>{l.title}</option>)}
        </select>
      </td>
      <td className="p-2">
        <select value={data.form} onChange={e => onUpdate(data.id, { form: e.target.value })} className={selectStyle}>
          <option value="ALL">Dạng</option>
          {forms.map(f => <option key={f.code} value={f.code}>{f.code} - {f.title}</option>)}
        </select>
      </td>
      <td className="p-2">
        <select value={data.level} onChange={e => onUpdate(data.id, { level: e.target.value })} className={selectStyle}>
          <option value="ALL">Mức</option>
          {Object.entries(LEVEL_MAP).map(([k, v]) => <option key={k} value={k}>{k}</option>)}
        </select>
      </td>
      <td className="p-2">
        <select value={data.type} onChange={e => onUpdate(data.id, { type: e.target.value })} className={selectStyle}>
          <option value="ALL">Loại</option>
          <option value="C">Trắc nghiệm</option>
          <option value="F">Đúng/Sai</option>
          <option value="S">Trả lời ngắn</option>
          <option value="T">Tự luận</option>
        </select>
      </td>
      <td className="p-2 text-center font-bold text-slate-500 text-[11px]" title={data.level !== 'ALL' && scopePool.length > availablePool.length ? `Mức ${data.level}: ${availablePool.length} câu (Tổng bài có ${scopePool.length} câu có thể bù mức liền kề)` : undefined}>
        {availablePool.length}
        {data.level !== 'ALL' && scopePool.length > availablePool.length && (
          <span className="text-[9px] text-amber-400/80 block">/{scopePool.length}</span>
        )}
      </td>
      <td className="p-2 w-24">
        <input 
          type="number" 
          min="0" 
          max={maxAllowed}
          value={data.neededCount} 
          onChange={e => onUpdate(data.id, { neededCount: Math.min(maxAllowed, Math.max(0, parseInt(e.target.value) || 0)) })} 
          className="w-full h-10 bg-[#0f172a] border border-slate-700 rounded-xl text-center text-[12px] font-black text-blue-400 outline-none focus:border-indigo-500 transition-all"
        />
      </td>
      <td className="p-2 text-center">
        <button onClick={() => onRemove(data.id)} className="p-2 text-rose-500 hover:bg-rose-500/10 rounded-lg transition-all"><Trash2 size={18}/></button>
      </td>
    </tr>
  );
};

// --- RANDOM MODAL ---
const RandomSelectionModal = ({ questions, onClose, onConfirm }: any) => {
  const [activeTab, setActiveTab] = useState<'MATRIX' | 'SMART'>('SMART');
  const [rows, setRows] = useState<any[]>([{ id: '1', grade: 'ALL', subject: 'ALL', chapter: 'ALL', lesson: 'ALL', form: 'ALL', type: 'ALL', level: 'ALL', neededCount: 0 }]);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  
  interface LevelCounts {
    N: number;
    H: number;
    V: number;
    C: number;
  }

  interface RangeBounds {
    min: number;
    max: number;
  }

  interface SmartPickConfig {
    grade: string;
    subject: string;
    chapter: string;
    lesson: string;
    selectedTypes: { C: boolean; F: boolean; S: boolean; T: boolean };
    targets: { C: number; F: number; S: number; T: number };
    pickMode: 'AUTO' | 'RANGE' | 'CUSTOM';
    rangeScope: 'TOTAL' | 'PER_TYPE';
    totalRange: RangeBounds;
    typeRanges: {
      C: RangeBounds;
      F: RangeBounds;
      S: RangeBounds;
      T: RangeBounds;
    };
    useCustomLevels?: boolean;
    customLevelTargets: {
      C: LevelCounts;
      F: LevelCounts;
      S: LevelCounts;
      T: LevelCounts;
    };
  }

  const [smartConfig, setSmartConfig] = useState<SmartPickConfig>(() => {
    const defaultConfig: SmartPickConfig = {
      grade: 'ALL', subject: 'ALL', chapter: 'ALL', lesson: 'ALL',
      selectedTypes: { C: true, F: true, S: true, T: true },
      targets: { C: 20, F: 10, S: 10, T: 10 },
      pickMode: 'AUTO',
      rangeScope: 'TOTAL',
      totalRange: { min: 25, max: 30 },
      typeRanges: {
        C: { min: 12, max: 16 },
        F: { min: 4, max: 6 },
        S: { min: 4, max: 6 },
        T: { min: 2, max: 4 }
      },
      useCustomLevels: false,
      customLevelTargets: {
        C: { N: 8, H: 6, V: 4, C: 2 },
        F: { N: 4, H: 3, V: 2, C: 1 },
        S: { N: 4, H: 3, V: 2, C: 1 },
        T: { N: 4, H: 3, V: 2, C: 1 }
      }
    };
    const savedV4 = localStorage.getItem('smartPickConfig_v4');
    if (savedV4) {
      try { 
        const parsed = JSON.parse(savedV4); 
        const resolvedPickMode: 'AUTO' | 'RANGE' | 'CUSTOM' =
          parsed.pickMode === 'RANGE' || parsed.pickMode === 'CUSTOM' || parsed.pickMode === 'AUTO'
            ? parsed.pickMode
            : parsed.useCustomLevels ? 'CUSTOM' : 'AUTO';
        return {
          ...defaultConfig,
          ...parsed,
          pickMode: resolvedPickMode,
          rangeScope: parsed.rangeScope === 'PER_TYPE' ? 'PER_TYPE' : 'TOTAL',
          totalRange: { ...defaultConfig.totalRange, ...(parsed.totalRange || {}) },
          typeRanges: {
            C: { ...defaultConfig.typeRanges.C, ...(parsed.typeRanges?.C || {}) },
            F: { ...defaultConfig.typeRanges.F, ...(parsed.typeRanges?.F || {}) },
            S: { ...defaultConfig.typeRanges.S, ...(parsed.typeRanges?.S || {}) },
            T: { ...defaultConfig.typeRanges.T, ...(parsed.typeRanges?.T || {}) }
          },
          selectedTypes: { ...defaultConfig.selectedTypes, ...(parsed.selectedTypes || {}) },
          targets: { ...defaultConfig.targets, ...(parsed.targets || {}) },
          customLevelTargets: {
            C: { ...defaultConfig.customLevelTargets.C, ...(parsed.customLevelTargets?.C || {}) },
            F: { ...defaultConfig.customLevelTargets.F, ...(parsed.customLevelTargets?.F || {}) },
            S: { ...defaultConfig.customLevelTargets.S, ...(parsed.customLevelTargets?.S || {}) },
            T: { ...defaultConfig.customLevelTargets.T, ...(parsed.customLevelTargets?.T || {}) }
          }
        };
      } catch (e) { console.error(e); }
    }
    const savedLegacy = localStorage.getItem('smartPickConfig_v3');
    if (savedLegacy) {
      try {
        const parsed = JSON.parse(savedLegacy);
        return {
          ...defaultConfig,
          grade: parsed.grade || 'ALL',
          subject: parsed.subject || 'ALL',
          chapter: parsed.chapter || 'ALL',
          lesson: 'ALL',
          pickMode: parsed.useCustomLevels ? 'CUSTOM' : 'AUTO',
          useCustomLevels: parsed.useCustomLevels ?? false,
          selectedTypes: { ...defaultConfig.selectedTypes, ...(parsed.selectedTypes || {}) },
          targets: { ...defaultConfig.targets, ...(parsed.targets || {}) },
          customLevelTargets: {
            C: { ...defaultConfig.customLevelTargets.C, ...(parsed.customLevelTargets?.C || {}) },
            F: { ...defaultConfig.customLevelTargets.F, ...(parsed.customLevelTargets?.F || {}) },
            S: { ...defaultConfig.customLevelTargets.S, ...(parsed.customLevelTargets?.S || {}) },
            T: { ...defaultConfig.customLevelTargets.T, ...(parsed.customLevelTargets?.T || {}) }
          }
        };
      } catch (e) { console.error(e); }
    }
    return defaultConfig;
  });

  const bankIndex = useMemo(() => {
    const index: any = { _grades: {} };
    questions.forEach((q: Question) => {
      const g = q.meta.grade === '0' ? '10' : q.meta.grade === '1' ? '11' : q.meta.grade === '2' ? '12' : q.meta.grade;
      const isTHCS = isGradeTHCS(g);
      const s = isTHCS ? 'THCS' : q.meta.subject;
      const c = q.meta.chapter;
      const l = q.meta.lesson;

      index._grades[g] = (index._grades[g] || 0) + 1;

      const key = `${g}-${s}`;
      if (!index[key]) index[key] = { C: 0, F: 0, S: 0, T: 0, total: 0, chapters: new Set(), lessons: {}, chapterTotals: {} };
      
      const chapKey = `${key}-${c}`;
      if (!index[key].lessons[c]) index[key].lessons[c] = new Set();
      
      const lessonKey = `${chapKey}-${l}`;
      if (!index[lessonKey]) index[lessonKey] = { C: 0, F: 0, S: 0, T: 0, total: 0 };
      
      index[key].chapters.add(c);
      index[key].lessons[c].add(l);
      index[key].chapterTotals[c] = (index[key].chapterTotals[c] || 0) + 1;
      index[key][q.type as QuestionType]++;
      index[key].total++;
      index[lessonKey][q.type as QuestionType]++;
      index[lessonKey].total++;
    });
    return index;
  }, [questions]);

  const dynamicChapters = useMemo(() => {
    if (smartConfig.grade === 'ALL') return [];
    const isTHCS = isGradeTHCS(smartConfig.grade);
    if (!isTHCS && smartConfig.subject === 'ALL') return [];
    const key = isTHCS ? `${smartConfig.grade}-THCS` : `${smartConfig.grade}-${smartConfig.subject}`;
    const codesInBank = bankIndex[key]?.chapters || new Set<string>();
    const curriculum = getCurriculumChapters(smartConfig.grade, smartConfig.subject);
    const result = [...curriculum];
    codesInBank.forEach((code: string) => {
      if (!result.find(c => c.code === code)) result.push({ code, title: `Chương ${code} (Dữ liệu nạp)`, lessons: [] });
    });
    return result;
  }, [bankIndex, smartConfig.grade, smartConfig.subject]);

  const dynamicLessons = useMemo(() => {
    if (smartConfig.grade === 'ALL' || smartConfig.chapter === 'ALL') return [];
    const isTHCS = isGradeTHCS(smartConfig.grade);
    if (!isTHCS && smartConfig.subject === 'ALL') return [];
    const key = isTHCS ? `${smartConfig.grade}-THCS` : `${smartConfig.grade}-${smartConfig.subject}`;
    const codesInBank = bankIndex[key]?.lessons[smartConfig.chapter] || new Set<string>();
    const curriculum = dynamicChapters.find(c => c.code === smartConfig.chapter)?.lessons || [];
    const result = [...curriculum];
    codesInBank.forEach((code: string) => {
      if (!result.find(l => l.code === code)) result.push({ code, title: `Bài ${code} (Dữ liệu nạp)`, types: [] });
    });
    return result;
  }, [bankIndex, smartConfig.grade, smartConfig.subject, smartConfig.chapter, dynamicChapters]);

  const matchesSmartScope = (q: Question, cfg: SmartPickConfig): boolean => {
    if (cfg.grade !== 'ALL') {
      const targetGradeCode = GRADE_TO_CODE[cfg.grade] || cfg.grade;
      if (q.meta.grade !== targetGradeCode) return false;
      const isTHCS = isGradeTHCS(cfg.grade);
      if (!isTHCS && cfg.subject !== 'ALL' && q.meta.subject !== cfg.subject) return false;
    }
    if (cfg.chapter !== 'ALL' && q.meta.chapter !== cfg.chapter) return false;
    if (cfg.lesson !== 'ALL' && q.meta.lesson !== cfg.lesson) return false;
    return true;
  };

  // Statistics for currently selected Grade, Subject, Chapter, Lesson (supports 'ALL')
  const lessonPool = useMemo(() => {
    return questions.filter((q: Question) => matchesSmartScope(q, smartConfig));
  }, [questions, smartConfig.grade, smartConfig.subject, smartConfig.chapter, smartConfig.lesson]);

  const availableStats = useMemo(() => {
    const stats: Record<QuestionType, { total: number; N: number; H: number; V: number; C: number; forms: Set<string> }> = {
      C: { total: 0, N: 0, H: 0, V: 0, C: 0, forms: new Set<string>() },
      F: { total: 0, N: 0, H: 0, V: 0, C: 0, forms: new Set<string>() },
      S: { total: 0, N: 0, H: 0, V: 0, C: 0, forms: new Set<string>() },
      T: { total: 0, N: 0, H: 0, V: 0, C: 0, forms: new Set<string>() },
    };
    const totalForms = new Set<string>();

    lessonPool.forEach((q: Question) => {
      const type = q.type as QuestionType;
      if (stats[type]) {
        stats[type].total++;
        let lv = q.level;
        if (lv === '1') lv = 'N';
        if (lv === '2') lv = 'H';
        if (lv === '3') lv = 'V';
        if (lv === '4') lv = 'C';
        
        if (lv === 'N' || lv === 'H' || lv === 'V' || lv === 'C') {
          stats[type][lv]++;
        }
        if (q.meta.form) {
          const bucketKey = getFormBucketKey(q);
          stats[type].forms.add(bucketKey);
          totalForms.add(bucketKey);
        }
      }
    });

    return { ...stats, totalForms };
  }, [lessonPool]);

  const updateSmartConfig = (updates: Partial<SmartPickConfig>) => {
    setSmartConfig(prev => {
      const next = { ...prev, ...updates };
      if (updates.grade !== undefined) {
        if (next.grade === 'ALL') {
          next.subject = 'ALL';
          next.chapter = 'ALL';
          next.lesson = 'ALL';
        } else {
          const isNextTHCS = isGradeTHCS(next.grade);
          next.subject = isNextTHCS ? 'D' : 'ALL';
          next.chapter = 'ALL';
          next.lesson = 'ALL';
        }
      } else if (updates.subject !== undefined) {
        next.chapter = 'ALL';
        next.lesson = 'ALL';
      } else if (updates.chapter !== undefined) {
        next.lesson = 'ALL';
      }
      localStorage.setItem('smartPickConfig_v4', JSON.stringify(next));
      return next;
    });
  };

  const addRow = () => {
    const lastRow = rows[rows.length - 1];
    setRows([...rows, { ...lastRow, id: Math.random().toString(36).substr(2, 9), neededCount: 0 }]);
  };

  const updateRow = (id: string, newData: any) => setRows(rows.map(r => r.id === id ? { ...r, ...newData } : r));
  const removeRow = (id: string) => rows.length > 1 && setRows(rows.filter(r => r.id !== id));

  // Tự động chọn phạm vi có câu hỏi khi mở modal nếu phạm vi mặc định đang trống
  useEffect(() => {
    if (questions.length === 0 || lessonPool.length > 0) return;
    const firstValid = questions.find((q: Question) => q.meta.grade && q.meta.chapter && q.meta.lesson);
    if (!firstValid) return;
    const g = firstValid.meta.grade === '0' ? '10' : firstValid.meta.grade === '1' ? '11' : firstValid.meta.grade === '2' ? '12' : firstValid.meta.grade;
    const isFirstTHCS = isGradeTHCS(g);
    setSmartConfig(prev => {
      const next: SmartPickConfig = {
        ...prev,
        grade: g,
        subject: isFirstTHCS ? 'D' : (firstValid.meta.subject || 'ALL'),
        chapter: firstValid.meta.chapter,
        lesson: 'ALL'
      };
      localStorage.setItem('smartPickConfig_v4', JSON.stringify(next));
      return next;
    });
  }, []);

  const handleSmartExecute = () => {
    setStatusNotice(null);
    const activeTypes = (Object.entries(smartConfig.selectedTypes)
      .filter(([_, val]) => val)
      .map(([key]) => key)) as QuestionType[];

    if (activeTypes.length === 0) {
      setStatusNotice("Vui lòng chọn ít nhất một loại câu hỏi!");
      return;
    }

    let resolvedTypeTargets: Record<QuestionType, number> = { C: 0, F: 0, S: 0, T: 0 };
    if (smartConfig.pickMode === 'RANGE') {
      let totalPickedFromRanges = 0;
      activeTypes.forEach(type => {
        const r = smartConfig.typeRanges[type] || { min: 0, max: 0 };
        const lo = Math.max(0, Math.min(r.min || 0, r.max || 0));
        const hi = Math.max(lo, Math.max(r.min || 0, r.max || 0));
        const chosen = lo + Math.floor(Math.random() * (hi - lo + 1));
        resolvedTypeTargets[type] = chosen;
        totalPickedFromRanges += chosen;
      });
      if (totalPickedFromRanges <= 0) {
        setStatusNotice("Vui lòng nhập khoảng số câu lớn hơn 0 cho ít nhất một loại đã chọn!");
        return;
      }
    }

    const finalSelected: Question[] = [];
    const usedUids = new Set<string>();

    activeTypes.forEach(type => {
      let levelTargets: Record<LevelCode, number>;

      if (smartConfig.pickMode === 'CUSTOM') {
        const customLT = smartConfig.customLevelTargets[type] || { N: 0, H: 0, V: 0, C: 0 };
        levelTargets = {
          'N': Math.max(0, customLT.N || 0),
          'H': Math.max(0, customLT.H || 0),
          'V': Math.max(0, customLT.V || 0),
          'C': Math.max(0, customLT.C || 0)
        };
      } else {
        const typeTargetTotal = smartConfig.pickMode === 'RANGE'
          ? (resolvedTypeTargets[type] || 0)
          : (smartConfig.targets[type] || 0);
        if (typeTargetTotal <= 0) return;
        levelTargets = computeLevelTargets4321(typeTargetTotal);
      }

      const typePool = questions.filter((q: Question) => 
        matchesSmartScope(q, smartConfig) && q.type === type
      );

      if (typePool.length === 0) return;

      const typeSelected: Question[] = [];
      const formPickCounts: Record<string, number> = {};
      const deficits: Record<LevelCode, number> = { N: 0, H: 0, V: 0, C: 0 };
      const exactOrder: LevelCode[] = ['N', 'H', 'V', 'C'];

      // BƯỚC 1: Bốc đúng mức độ trước (xoay vòng tuần tự Dạng 1 -> 2 -> 3 -> quay lại 1, 2, 3)
      exactOrder.forEach(lv => {
        const targetForLevel = levelTargets[lv];
        if (targetForLevel <= 0) return;

        const exactPool = typePool.filter(q => normalizeLevel(q.level) === lv && !usedUids.has(q.uid));
        const picked = pickFromPoolRoundRobin(exactPool, targetForLevel, usedUids, formPickCounts);
        typeSelected.push(...picked);
        deficits[lv] = targetForLevel - picked.length;
      });

      // BƯỚC 2: Nếu thiếu câu ở mức độ nào, tự động bù bằng mức độ liền kề trước nó (VD: VDC -> VD -> TH -> NB)
      const fallbackProcessOrder: LevelCode[] = ['C', 'V', 'H', 'N'];
      fallbackProcessOrder.forEach(lv => {
        let remaining = deficits[lv];
        if (remaining <= 0) return;

        const fallbackLevels = LEVEL_FALLBACK_ORDER[lv].slice(1);
        for (const fbLv of fallbackLevels) {
          if (remaining <= 0) break;
          const fbPool = typePool.filter(q => normalizeLevel(q.level) === fbLv && !usedUids.has(q.uid));
          if (fbPool.length === 0) continue;

          const picked = pickFromPoolRoundRobin(fbPool, remaining, usedUids, formPickCounts);
          typeSelected.push(...picked);
          remaining -= picked.length;
        }
        deficits[lv] = remaining;
      });

      // BƯỚC 3: Nếu vẫn thiếu và còn câu chưa rõ mức độ trong cùng bài học, lấy nốt để đảm bảo đủ số lượng
      const totalStillNeeded = deficits.N + deficits.H + deficits.V + deficits.C;
      if (totalStillNeeded > 0) {
        const leftoverPool = typePool.filter(q => !usedUids.has(q.uid));
        const picked = pickFromPoolRoundRobin(leftoverPool, totalStillNeeded, usedUids, formPickCounts);
        typeSelected.push(...picked);
      }

      // Sắp xếp đầu ra theo đúng vòng xoay Dạng 1 -> Dạng 2 -> Dạng 3 -> quay lại Dạng 1, 2, 3...
      finalSelected.push(...interleaveByFormSequential(typeSelected));
    });

    if (finalSelected.length === 0) {
      setStatusNotice("Bài học đang chọn hiện có 0 câu thuộc loại đã tích trong kho. Hãy kiểm tra lại Chương / Bài hoặc loại câu hỏi!");
    } else {
      onConfirm(finalSelected);
    }
  };

  const handleMatrixExecute = () => {
    setStatusNotice(null);
    const globalSelectedUids = new Set<string>();
    const finalQuestions: Question[] = [];

    rows.forEach(row => {
      if (row.neededCount <= 0) return;
      const basePool = questions.filter((q: Question) => {
        const qGrade = q.meta.grade === '0' ? '10' : q.meta.grade === '1' ? '11' : q.meta.grade === '2' ? '12' : q.meta.grade;
        const isQTHCS = isGradeTHCS(qGrade);
        return (row.grade === 'ALL' || qGrade === row.grade) && 
               (row.subject === 'ALL' || isQTHCS || q.meta.subject === row.subject) && 
               (row.chapter === 'ALL' || q.meta.chapter === row.chapter) && 
               (row.lesson === 'ALL' || q.meta.lesson === row.lesson) && 
               (row.form === 'ALL' || q.meta.form === row.form) && 
               (row.type === 'ALL' || q.type === row.type) && 
               !globalSelectedUids.has(q.uid);
      });
      if (basePool.length === 0) return;

      const rowSelected: Question[] = [];
      const formPickCounts: Record<string, number> = {};
      if (row.level === 'ALL') {
        const picked = pickFromPoolRoundRobin(basePool, row.neededCount, globalSelectedUids, formPickCounts);
        rowSelected.push(...picked);
      } else {
        let remaining = row.neededCount;
        const levelOrder = LEVEL_FALLBACK_ORDER[row.level as LevelCode] || [row.level as LevelCode];
        for (const lv of levelOrder) {
          if (remaining <= 0) break;
          const lvPool = basePool.filter(q => normalizeLevel(q.level) === lv && !globalSelectedUids.has(q.uid));
          if (lvPool.length === 0) continue;
          const picked = pickFromPoolRoundRobin(lvPool, remaining, globalSelectedUids, formPickCounts);
          rowSelected.push(...picked);
          remaining -= picked.length;
        }
        if (remaining > 0) {
          const leftover = basePool.filter(q => !globalSelectedUids.has(q.uid));
          const picked = pickFromPoolRoundRobin(leftover, remaining, globalSelectedUids, formPickCounts);
          rowSelected.push(...picked);
        }
      }
      finalQuestions.push(...interleaveByFormSequential(rowSelected));
    });

    if (finalQuestions.length === 0) {
      setStatusNotice("Chưa có câu hỏi nào được chọn. Hãy nhập số lượng cần lấy ở các dòng có câu trong kho!");
    } else {
      onConfirm(finalQuestions);
    }
  };

  const typeMapInfo = [
    { key: 'C', name: 'Trắc nghiệm', available: availableStats.C },
    { key: 'F', name: 'Đúng / Sai', available: availableStats.F },
    { key: 'S', name: 'Trả lời ngắn', available: availableStats.S },
    { key: 'T', name: 'Tự luận', available: availableStats.T }
  ] as const;

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/90 backdrop-blur-md p-3 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-[#1e293b] border border-slate-700/80 w-full max-w-6xl rounded-3xl shadow-2xl flex flex-col max-h-[92vh] h-auto overflow-hidden">
        
        {/* Modal Header */}
        <div className="px-5 py-3.5 border-b border-slate-700/80 flex flex-wrap items-center justify-between gap-3 bg-slate-800/80">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <div className="p-1.5 bg-indigo-500/20 rounded-lg text-indigo-400">
                <Dices size={20} />
              </div>
              <h2 className="text-xs sm:text-sm font-black uppercase text-white tracking-wider">
                Bốc câu hỏi tự động
              </h2>
            </div>
            
            <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-800">
              <button 
                onClick={() => setActiveTab('SMART')} 
                className={`px-3.5 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 ${activeTab === 'SMART' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'}`}
              >
                <Wand2 size={13}/> Bốc theo Chương / Bài
              </button>
              <button 
                onClick={() => setActiveTab('MATRIX')} 
                className={`px-3.5 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${activeTab === 'MATRIX' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'}`}
              >
                Ma trận tùy chỉnh
              </button>
            </div>
          </div>

          <button onClick={onClose} className="p-1.5 hover:bg-slate-700 rounded-full transition-all text-slate-400 hover:text-white">
            <X size={22}/>
          </button>
        </div>
        
        {/* Modal Body */}
        <div className="flex-1 overflow-auto p-4 sm:p-5 custom-scrollbar space-y-4">
          {activeTab === 'MATRIX' ? (
            <div className="space-y-4">
              <table className="w-full text-left text-[11px] border-separate border-spacing-y-1.5">
                <thead className="sticky top-0 bg-[#1e293b] z-20">
                  <tr className="text-slate-400 uppercase font-black tracking-wider text-[10px]">
                    <th className="p-2 pb-2">Lớp</th>
                    <th className="p-2 pb-2">Môn</th>
                    <th className="p-2 pb-2">Chương</th>
                    <th className="p-2 pb-2">Bài</th>
                    <th className="p-2 pb-2">Dạng</th>
                    <th className="p-2 pb-2">Mức</th>
                    <th className="p-2 pb-2">Loại</th>
                    <th className="p-2 pb-2 text-center">Có</th>
                    <th className="p-2 pb-2 text-center">Lấy</th>
                    <th className="p-2 pb-2 text-center">Xóa</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(row => <MatrixRow key={row.id} data={row} allQuestions={questions} onUpdate={updateRow} onRemove={removeRow} />)}
                </tbody>
              </table>
              <button onClick={addRow} className="w-full h-11 border border-dashed border-slate-700 hover:border-indigo-500/50 hover:bg-indigo-500/5 text-slate-400 hover:text-indigo-400 rounded-xl flex items-center justify-center gap-2 font-black uppercase text-[10px] tracking-wider transition-all group">
                <PlusCircle size={18} className="group-hover:scale-110 transition-transform"/> Thêm dòng cấu hình
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              
              {/* Scope Selection: Grade, Subject, Chapter, Lesson */}
              <div className="bg-slate-900/60 p-3.5 rounded-2xl border border-slate-800/90 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[10px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-2">
                    <ListFilter size={14} className="text-indigo-400" /> Chọn phạm vi Chương / Bài học
                  </div>
                  <span className="text-[10px] font-bold text-emerald-400/90">
                    Đang lọc: {lessonPool.length} câu trong kho
                  </span>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-[9px] font-bold text-slate-400 uppercase ml-1">Khối lớp</label>
                    <select value={smartConfig.grade} onChange={e => updateSmartConfig({grade: e.target.value})} className="w-full h-9 bg-slate-950 border border-slate-700/80 rounded-xl px-2.5 text-white font-bold outline-none focus:border-indigo-500 text-xs shadow-inner">
                      <option value="ALL">Tất cả Khối lớp{questions.length > 0 ? ` (${questions.length} câu)` : ''}</option>
                      {Object.entries(GRADE_MAP).map(([k, v]) => {
                        const val = k === '0' ? '10' : k === '1' ? '11' : k === '2' ? '12' : k;
                        const gCount = bankIndex._grades?.[val] || 0;
                        return <option key={k} value={val}>{v}{gCount > 0 ? ` (${gCount} câu)` : ''}</option>;
                      })}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[9px] font-bold text-slate-400 uppercase ml-1">Phân môn</label>
                    {smartConfig.grade === 'ALL' ? (
                      <div className="w-full h-9 bg-slate-950/60 border border-slate-700/80 rounded-xl px-2.5 flex items-center text-slate-400 font-bold text-xs">
                        Tất cả Phân môn
                      </div>
                    ) : isGradeTHCS(smartConfig.grade) ? (
                      <div className="w-full h-9 bg-slate-950/60 border border-slate-700/80 rounded-xl px-2.5 flex items-center text-slate-400 font-bold text-xs">
                        Toán THCS
                      </div>
                    ) : (
                      <select value={smartConfig.subject} onChange={e => updateSmartConfig({subject: e.target.value})} className="w-full h-9 bg-slate-950 border border-slate-700/80 rounded-xl px-2.5 text-white font-bold outline-none focus:border-indigo-500 text-xs shadow-inner">
                        <option value="ALL">Tất cả Phân môn</option>
                        {getAvailableSubjects(smartConfig.grade).map(s => {
                          const sCount = bankIndex[`${smartConfig.grade}-${s.code}`]?.total || 0;
                          return <option key={s.code} value={s.code}>{s.title}{sCount > 0 ? ` (${sCount} câu)` : ''}</option>;
                        })}
                      </select>
                    )}
                  </div>
                  <div className="space-y-1 col-span-2 md:col-span-1">
                    <div className="flex items-center justify-between px-1">
                      <label className="text-[9px] font-bold text-slate-400 uppercase">Chương học</label>
                      {smartConfig.chapter !== 'ALL' && (
                        <button
                          type="button"
                          onClick={() => updateSmartConfig({ chapter: 'ALL' })}
                          className="text-[9px] font-black text-indigo-400 hover:text-indigo-300 uppercase"
                        >
                          Tất cả chương
                        </button>
                      )}
                    </div>
                    <select value={smartConfig.chapter} onChange={e => updateSmartConfig({chapter: e.target.value})} className="w-full h-9 bg-slate-950 border border-slate-700/80 rounded-xl px-2.5 text-white font-bold outline-none focus:border-indigo-500 truncate text-xs shadow-inner">
                      <option value="ALL">Tất cả Chương</option>
                      {dynamicChapters.map(c => {
                        const key = isGradeTHCS(smartConfig.grade) ? `${smartConfig.grade}-THCS` : `${smartConfig.grade}-${smartConfig.subject}`;
                        const chapCount = bankIndex[key]?.chapterTotals?.[c.code] || 0;
                        return <option key={c.code} value={c.code}>{c.title}{chapCount > 0 ? ` (${chapCount} câu)` : ''}</option>;
                      })}
                    </select>
                  </div>
                  <div className="space-y-1 col-span-2 md:col-span-1">
                    <div className="flex items-center justify-between px-1">
                      <label className="text-[9px] font-bold text-slate-400 uppercase">Bài học</label>
                      <button
                        type="button"
                        onClick={() => updateSmartConfig({ lesson: 'ALL' })}
                        className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded transition-all ${
                          smartConfig.lesson === 'ALL'
                            ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                            : 'text-indigo-400 hover:text-indigo-300 hover:bg-indigo-500/10'
                        }`}
                      >
                        {smartConfig.lesson === 'ALL' ? '✓ Tất cả bài' : 'Chọn tất cả bài'}
                      </button>
                    </div>
                    <select value={smartConfig.lesson} onChange={e => updateSmartConfig({lesson: e.target.value})} className="w-full h-9 bg-slate-950 border border-slate-700/80 rounded-xl px-2.5 text-white font-bold outline-none focus:border-indigo-500 truncate text-xs shadow-inner">
                      <option value="ALL">
                        Tất cả Bài học{(() => {
                          if (smartConfig.chapter === 'ALL') return lessonPool.length > 0 ? ` (${lessonPool.length} câu)` : '';
                          const key = isGradeTHCS(smartConfig.grade) ? `${smartConfig.grade}-THCS` : `${smartConfig.grade}-${smartConfig.subject}`;
                          const chapCount = bankIndex[key]?.chapterTotals?.[smartConfig.chapter] || 0;
                          return chapCount > 0 ? ` (${chapCount} câu)` : '';
                        })()}
                      </option>
                      {dynamicLessons.map(l => {
                        const key = isGradeTHCS(smartConfig.grade) ? `${smartConfig.grade}-THCS` : `${smartConfig.grade}-${smartConfig.subject}`;
                        const countInLesson = bankIndex[`${key}-${smartConfig.chapter}-${l.code}`]?.total || 0;
                        return <option key={l.code} value={l.code}>{l.title}{countInLesson > 0 ? ` (${countInLesson} câu)` : ''}</option>;
                      })}
                    </select>
                  </div>
                </div>
              </div>

              {/* Mode Toggle: Auto 4:3:2:1 vs Range Min-Max vs Custom Level Counts */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 bg-slate-900/60 p-3 rounded-2xl border border-slate-800">
                <div className="flex items-center gap-2 text-xs font-black text-slate-200">
                  <Zap size={16} className="text-amber-400" />
                  <span>Chế độ chọn số lượng & phân bổ mức độ:</span>
                </div>
                <div className="flex flex-wrap bg-slate-950 p-1 rounded-xl border border-slate-800 gap-1">
                  <button 
                    type="button"
                    onClick={() => updateSmartConfig({ pickMode: 'AUTO', useCustomLevels: false })}
                    className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${smartConfig.pickMode === 'AUTO' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'}`}
                  >
                    ⚡ Số cố định (4:3:2:1)
                  </button>
                  <button 
                    type="button"
                    onClick={() => updateSmartConfig({ pickMode: 'RANGE', useCustomLevels: false })}
                    className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${smartConfig.pickMode === 'RANGE' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'}`}
                  >
                    🎯 Chọn theo khoảng (Min – Max)
                  </button>
                  <button 
                    type="button"
                    onClick={() => updateSmartConfig({ pickMode: 'CUSTOM', useCustomLevels: true })}
                    className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${smartConfig.pickMode === 'CUSTOM' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'}`}
                  >
                    ⚙️ Tùy chỉnh NB - TH - VD - VDC
                  </button>
                </div>
              </div>

              {/* Range Configuration Bar (shown when pickMode === 'RANGE') */}
              {smartConfig.pickMode === 'RANGE' && (() => {
                const activeTypes = (Object.entries(smartConfig.selectedTypes)
                  .filter(([_, v]) => v)
                  .map(([k]) => k)) as QuestionType[];
                const bankCounts: Record<QuestionType, number> = {
                  C: availableStats.C.total,
                  F: availableStats.F.total,
                  S: availableStats.S.total,
                  T: availableStats.T.total
                };
                const activeBankTotal = activeTypes.reduce((sum, t) => sum + bankCounts[t], 0);
                const perTypeMinSum = activeTypes.reduce((sum, t) => sum + Math.min(smartConfig.typeRanges[t]?.min || 0, smartConfig.typeRanges[t]?.max || 0), 0);
                const perTypeMaxSum = activeTypes.reduce((sum, t) => sum + Math.max(smartConfig.typeRanges[t]?.min || 0, smartConfig.typeRanges[t]?.max || 0), 0);

                const applyTotalRangeToCards = (targetMin: number, targetMax: number) => {
                  const typesToFill: QuestionType[] = activeTypes.length > 0 ? activeTypes : ['C', 'F', 'S', 'T'];
                  const minDist = distributeTotalAcrossTypes(targetMin, typesToFill, bankCounts, true);
                  const maxDist = distributeTotalAcrossTypes(targetMax, typesToFill, bankCounts, true);
                  const nextTypeRanges = { ...smartConfig.typeRanges };
                  typesToFill.forEach(t => {
                    nextTypeRanges[t] = {
                      min: minDist[t] || 0,
                      max: Math.max(minDist[t] || 0, maxDist[t] || 0)
                    };
                  });
                  updateSmartConfig({
                    totalRange: { min: targetMin, max: targetMax },
                    typeRanges: nextTypeRanges
                  });
                };

                // Gợi ý khoảng vừa đủ theo độ lớn kho (không tham lấy hết khi ngân hàng có nhiều câu)
                const handleCuratedEstimate = () => {
                  if (activeBankTotal <= 0) {
                    applyTotalRangeToCards(25, 30);
                    return;
                  }
                  let estMin: number;
                  let estMax: number;
                  if (activeBankTotal <= 15) {
                    estMin = Math.max(1, Math.round(activeBankTotal * 0.5));
                    estMax = Math.max(estMin, Math.round(activeBankTotal * 0.75));
                  } else if (activeBankTotal <= 40) {
                    estMin = 15;
                    estMax = Math.min(activeBankTotal, 22);
                  } else if (activeBankTotal <= 100) {
                    estMin = 25;
                    estMax = 35;
                  } else if (activeBankTotal <= 250) {
                    estMin = 35;
                    estMax = 50;
                  } else {
                    estMin = 45;
                    estMax = 60;
                  }
                  applyTotalRangeToCards(estMin, estMax);
                };

                return (
                  <div className="bg-indigo-950/25 p-3.5 rounded-2xl border border-indigo-500/30 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Target size={15} className="text-indigo-400" />
                        <span className="text-[11px] font-black uppercase tracking-wider text-white">
                          Chọn nhanh khoảng gợi ý (tự điền vào 4 mục bên dưới để bạn chỉnh tự do)
                        </span>
                      </div>
                      <span className="px-2.5 py-1 bg-slate-950 rounded-lg border border-indigo-500/30 text-[10px] font-black text-indigo-300">
                        Tổng cả đề: {perTypeMinSum === perTypeMaxSum ? `${perTypeMinSum}` : `${perTypeMinSum} – ${perTypeMaxSum}`} câu
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[9px] font-black text-slate-400 uppercase mr-0.5">Gợi ý gọn vừa đủ:</span>
                      {RANGE_PRESETS.map(p => {
                        const isActive = perTypeMinSum === p.min && perTypeMaxSum === p.max;
                        return (
                          <button
                            key={p.label}
                            type="button"
                            onClick={() => applyTotalRangeToCards(p.min, p.max)}
                            className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-all ${
                              isActive
                                ? 'bg-indigo-600/30 border-indigo-400 text-white shadow'
                                : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:text-white hover:border-slate-600'
                            }`}
                          >
                            {p.label} <span className="text-indigo-300 font-black">({p.min}–{p.max})</span>
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={handleCuratedEstimate}
                        className="px-2.5 py-1 rounded-lg text-[10px] font-black border bg-emerald-500/15 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25 transition-all"
                        title="Tự chọn một khoảng tinh gọn vừa đủ, không lấy dàn trải hết cả kho"
                      >
                        ✨ Chọn lọc vừa đủ ({activeBankTotal > 0 ? `kho ${activeBankTotal}` : 'mặc định'})
                      </button>
                    </div>
                  </div>
                );
              })()}

              {/* Cards for Question Types (Trắc nghiệm, Đúng/Sai, Trả lời ngắn, Tự luận) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {(() => {
                  return typeMapInfo.map(tInfo => {
                    const typeKey = tInfo.key as QuestionType;
                    const isChecked = smartConfig.selectedTypes[typeKey];
                    const totalInBank = tInfo.available.total;
                    const autoTargets = computeLevelTargets4321(smartConfig.targets[typeKey] || 0);
                    const typeRange = smartConfig.typeRanges[typeKey] || { min: 0, max: 0 };
                    const typeLo = Math.max(0, Math.min(typeRange.min || 0, typeRange.max || 0));
                    const typeHi = Math.max(typeLo, Math.max(typeRange.min || 0, typeRange.max || 0));
                    const rangeLoLv = computeLevelTargets4321(typeLo);
                    const rangeHiLv = computeLevelTargets4321(typeHi);
                    
                    return (
                      <div 
                        key={typeKey} 
                        className={`p-3.5 rounded-2xl border transition-all ${
                          isChecked 
                            ? 'bg-slate-900/80 border-indigo-500/50 shadow-lg' 
                            : 'bg-slate-950/40 border-slate-800/80 opacity-60'
                        }`}
                      >
                        {/* Card Header */}
                        <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-800/80">
                          <div className="flex items-center gap-2">
                            <input 
                              type="checkbox" 
                              id={`check-${typeKey}`} 
                              checked={isChecked} 
                              onChange={e => updateSmartConfig({
                                selectedTypes: { ...smartConfig.selectedTypes, [typeKey]: e.target.checked }
                              })} 
                              className="w-4 h-4 rounded accent-indigo-500 cursor-pointer" 
                            />
                            <label htmlFor={`check-${typeKey}`} className="text-xs font-black text-white uppercase tracking-wider cursor-pointer">
                              {tInfo.name}
                            </label>
                          </div>
                          <span className="px-2 py-0.5 bg-slate-950 rounded-md border border-slate-800 text-[9px] font-black text-slate-400">
                            Kho: {totalInBank}
                          </span>
                        </div>

                        {/* Input fields based on pickMode */}
                        {smartConfig.pickMode === 'AUTO' ? (
                          <div className="space-y-2">
                            <label className="text-[9px] font-bold text-slate-400 uppercase">Tổng số câu cần bốc</label>
                            <div className="relative">
                              <input 
                                type="number" 
                                disabled={!isChecked}
                                min="0"
                                max={totalInBank}
                                value={smartConfig.targets[typeKey]} 
                                onChange={e => updateSmartConfig({
                                  targets: { ...smartConfig.targets, [typeKey]: parseInt(e.target.value) || 0 }
                                })}
                                className="w-full h-11 bg-slate-950 border border-slate-700/80 rounded-xl px-4 text-lg font-black text-indigo-400 outline-none focus:border-indigo-500 text-center shadow-inner"
                              />
                            </div>
                            
                            {/* Calculated 4:3:2:1 Preview */}
                            {isChecked && (
                              <div className="text-[9px] text-slate-400 font-bold bg-slate-950/80 p-2 rounded-lg border border-slate-800/80 text-center space-x-1.5">
                                <span className="text-blue-400">NB: {autoTargets.N}</span>
                                <span>•</span>
                                <span className="text-emerald-400">TH: {autoTargets.H}</span>
                                <span>•</span>
                                <span className="text-amber-400">VD: {autoTargets.V}</span>
                                <span>•</span>
                                <span className="text-rose-400">VDC: {autoTargets.C}</span>
                              </div>
                            )}
                          </div>
                        ) : smartConfig.pickMode === 'RANGE' ? (
                          <div className="space-y-2">
                            <label className="text-[9px] font-bold text-slate-400 uppercase">Khoảng số câu (Từ – Đến)</label>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                disabled={!isChecked}
                                min="0"
                                value={typeRange.min}
                                onChange={e => updateSmartConfig({
                                  typeRanges: {
                                    ...smartConfig.typeRanges,
                                    [typeKey]: { ...typeRange, min: Math.max(0, parseInt(e.target.value) || 0) }
                                  }
                                })}
                                className="w-full h-11 bg-slate-950 border border-slate-700/80 rounded-xl text-base font-black text-indigo-400 outline-none focus:border-indigo-500 text-center shadow-inner"
                              />
                              <span className="text-slate-500 font-black text-xs">–</span>
                              <input
                                type="number"
                                disabled={!isChecked}
                                min="0"
                                value={typeRange.max}
                                onChange={e => updateSmartConfig({
                                  typeRanges: {
                                    ...smartConfig.typeRanges,
                                    [typeKey]: { ...typeRange, max: Math.max(0, parseInt(e.target.value) || 0) }
                                  }
                                })}
                                className="w-full h-11 bg-slate-950 border border-slate-700/80 rounded-xl text-base font-black text-indigo-400 outline-none focus:border-indigo-500 text-center shadow-inner"
                              />
                            </div>
                            {isChecked && (
                              <div className="text-[9px] text-slate-400 font-bold bg-slate-950/80 p-2 rounded-lg border border-slate-800/80 text-center space-x-1">
                                <span className="text-blue-400">NB: {formatLevelRange(rangeLoLv.N, rangeHiLv.N)}</span>
                                <span>•</span>
                                <span className="text-emerald-400">TH: {formatLevelRange(rangeLoLv.H, rangeHiLv.H)}</span>
                                <span>•</span>
                                <span className="text-amber-400">VD: {formatLevelRange(rangeLoLv.V, rangeHiLv.V)}</span>
                                <span>•</span>
                                <span className="text-rose-400">VDC: {formatLevelRange(rangeLoLv.C, rangeHiLv.C)}</span>
                              </div>
                            )}
                          </div>
                        ) : (
                        <div className="space-y-2">
                          <div className="grid grid-cols-2 gap-2">
                            {/* NB */}
                            <div className="bg-slate-950/80 p-2 rounded-xl border border-slate-800 space-y-1">
                              <div className="flex justify-between items-center text-[9px]">
                                <span className="font-black text-blue-400 uppercase">1. NB</span>
                                <span className="text-slate-500 font-semibold">Kho:{tInfo.available.N}</span>
                              </div>
                              <input 
                                type="number" 
                                disabled={!isChecked}
                                min="0"
                                max={totalInBank}
                                value={smartConfig.customLevelTargets[typeKey]?.N ?? 0}
                                onChange={e => updateSmartConfig({
                                  customLevelTargets: {
                                    ...smartConfig.customLevelTargets,
                                    [typeKey]: { ...smartConfig.customLevelTargets[typeKey], N: parseInt(e.target.value) || 0 }
                                  }
                                })}
                                className="w-full h-8 bg-slate-900 border border-slate-700/60 rounded-lg text-center text-xs font-black text-white outline-none focus:border-indigo-500"
                              />
                            </div>

                            {/* TH */}
                            <div className="bg-slate-950/80 p-2 rounded-xl border border-slate-800 space-y-1">
                              <div className="flex justify-between items-center text-[9px]">
                                <span className="font-black text-emerald-400 uppercase">2. TH</span>
                                <span className="text-slate-500 font-semibold">Kho:{tInfo.available.H}</span>
                              </div>
                              <input 
                                type="number" 
                                disabled={!isChecked}
                                min="0"
                                max={totalInBank}
                                value={smartConfig.customLevelTargets[typeKey]?.H ?? 0}
                                onChange={e => updateSmartConfig({
                                  customLevelTargets: {
                                    ...smartConfig.customLevelTargets,
                                    [typeKey]: { ...smartConfig.customLevelTargets[typeKey], H: parseInt(e.target.value) || 0 }
                                  }
                                })}
                                className="w-full h-8 bg-slate-900 border border-slate-700/60 rounded-lg text-center text-xs font-black text-white outline-none focus:border-indigo-500"
                              />
                            </div>

                            {/* VD */}
                            <div className="bg-slate-950/80 p-2 rounded-xl border border-slate-800 space-y-1">
                              <div className="flex justify-between items-center text-[9px]">
                                <span className="font-black text-amber-400 uppercase">3. VD</span>
                                <span className="text-slate-500 font-semibold">Kho:{tInfo.available.V}</span>
                              </div>
                              <input 
                                type="number" 
                                disabled={!isChecked}
                                min="0"
                                max={totalInBank}
                                value={smartConfig.customLevelTargets[typeKey]?.V ?? 0}
                                onChange={e => updateSmartConfig({
                                  customLevelTargets: {
                                    ...smartConfig.customLevelTargets,
                                    [typeKey]: { ...smartConfig.customLevelTargets[typeKey], V: parseInt(e.target.value) || 0 }
                                  }
                                })}
                                className="w-full h-8 bg-slate-900 border border-slate-700/60 rounded-lg text-center text-xs font-black text-white outline-none focus:border-indigo-500"
                              />
                            </div>

                            {/* VDC */}
                            <div className="bg-slate-950/80 p-2 rounded-xl border border-slate-800 space-y-1">
                              <div className="flex justify-between items-center text-[9px]">
                                <span className="font-black text-rose-400 uppercase">4. VDC</span>
                                <span className="text-slate-500 font-semibold">Kho:{tInfo.available.C}</span>
                              </div>
                              <input 
                                type="number" 
                                disabled={!isChecked}
                                min="0"
                                max={totalInBank}
                                value={smartConfig.customLevelTargets[typeKey]?.C ?? 0}
                                onChange={e => updateSmartConfig({
                                  customLevelTargets: {
                                    ...smartConfig.customLevelTargets,
                                    [typeKey]: { ...smartConfig.customLevelTargets[typeKey], C: parseInt(e.target.value) || 0 }
                                  }
                                })}
                                className="w-full h-8 bg-slate-900 border border-slate-700/60 rounded-lg text-center text-xs font-black text-white outline-none focus:border-indigo-500"
                              />
                            </div>
                          </div>

                          {/* Sum label */}
                          {isChecked && (
                            <div className="text-[10px] font-black text-indigo-400 text-right pr-1">
                              Tổng cộng: {(smartConfig.customLevelTargets[typeKey]?.N || 0) + (smartConfig.customLevelTargets[typeKey]?.H || 0) + (smartConfig.customLevelTargets[typeKey]?.V || 0) + (smartConfig.customLevelTargets[typeKey]?.C || 0)} câu
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                });
              })()}
              </div>

              {/* Form Coverage & Adjacent Level Fallback Guarantee Card */}
              <div className="bg-slate-900/40 p-3 rounded-2xl border border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300">
                <div className="flex items-center gap-2">
                  <ShieldCheck size={18} className="text-emerald-400 flex-shrink-0" />
                  <span>
                    <strong className="text-white">Xoay vòng tuần tự ({availableStats.totalForms.size} dạng):</strong> Dạng 1 → 2 → 3 → quay lại từ đầu & <strong className="text-amber-300">Tự động bù mức liền kề trước</strong> (VDC → VD → TH → NB).
                  </span>
                </div>
                <span className="text-[9px] font-bold px-2 py-0.5 bg-emerald-500/10 text-emerald-400 rounded border border-emerald-500/20 whitespace-nowrap">
                  Xoay đều 1 → 2 → 3
                </span>
              </div>

            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3.5 border-t border-slate-700/80 flex flex-wrap justify-between items-center gap-3 bg-slate-800/80">
          <div className={`text-[10px] font-bold uppercase tracking-wider flex items-center gap-2 ${statusNotice ? 'text-amber-400' : 'text-slate-400'}`}>
            {statusNotice ? (
              <>
                <AlertTriangle size={16} className="text-amber-400 shrink-0"/>
                <span>{statusNotice}</span>
              </>
            ) : (
              <>
                <CheckCircle size={16} className="text-emerald-500 shrink-0"/>
                <span>
                  {activeTab === 'SMART' && smartConfig.pickMode === 'RANGE'
                    ? 'Sẵn sàng bốc ngẫu nhiên theo khoảng từng mục (tỉ lệ 4:3:2:1)'
                    : activeTab === 'SMART' && smartConfig.pickMode === 'AUTO'
                      ? 'Sẵn sàng bốc câu hỏi theo tỉ lệ 4:3:2:1'
                      : 'Sẵn sàng bốc câu hỏi'}
                </span>
              </>
            )}
          </div>
          <div className="flex gap-3 items-center">
            <button onClick={onClose} className="px-4 py-2 text-[11px] font-black uppercase text-slate-400 hover:text-white tracking-wider transition-all">
              Hủy bỏ
            </button>
            <button 
              onClick={activeTab === 'MATRIX' ? handleMatrixExecute : handleSmartExecute} 
              className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-[11px] font-black uppercase tracking-wider shadow-lg shadow-indigo-900/30 active:scale-95 transition-all flex items-center gap-2"
            >
              <Dices size={18}/>
              {activeTab === 'MATRIX' ? 'Bốc theo ma trận' : 'Bốc ngay'}
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};

interface ManageQuestionsProps {
  questions: Question[];
  onAddToExam: (qs: Question[]) => void;
  onDelete: (uids: string[]) => void;
  setQuestions: React.Dispatch<React.SetStateAction<Question[]>>;
  onTransferToVerifier: (qs: Question[]) => void;
  onTransferToSorter?: (latexText: string) => void;
}

const ManageQuestions: React.FC<ManageQuestionsProps> = ({ questions, onAddToExam, onDelete, setQuestions, onTransferToVerifier, onTransferToSorter }) => {
  const [fGrade, setFGrade] = useState<string>('ALL');
  const [fSub, setFSub] = useState<SubjectCode | 'ALL'>('ALL');
  const [fChap, setFChap] = useState<string>('ALL');
  const [fLes, setFLes] = useState<string>('ALL');
  const [fForm, setFForm] = useState<string>('ALL');
  const [fLevel, setFLevel] = useState<LevelCode | 'ALL'>('ALL');
  const [fType, setFType] = useState<QuestionType | 'ALL'>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  
  const [showFilters, setShowFilters] = useState(false);
  const [activeTab, setActiveTab] = useState<'NGANHANG' | 'IDLOI'>('NGANHANG');
  const [selectedSourceUids, setSelectedSourceUids] = useState<Set<string>>(new Set());
  const [examList, setExamList] = useState<Question[]>([]);
  const [selectedExamUids, setSelectedExamUids] = useState<Set<string>>(new Set());
  const [currentPreviewUid, setCurrentPreviewUid] = useState<string | null>(null);
  const [isEditMode, setIsEditMode] = useState(false);
  const [editText, setEditText] = useState('');
  const [isRandomModalOpen, setIsRandomModalOpen] = useState(false);
  const [isLoadModalOpen, setIsLoadModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  
  const [isDupModalOpen, setIsDupModalOpen] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [copiedSelected, setCopiedSelected] = useState(false);
  const [copiedExamAll, setCopiedExamAll] = useState(false);
  const [inlineToast, setInlineToast] = useState<{ message: string; tone: 'success' | 'error' } | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const copySelectedTimerRef = useRef<number | null>(null);
  const copyExamTimerRef = useRef<number | null>(null);

  const showToast = (message: string, tone: 'success' | 'error' = 'success') => {
    setInlineToast({ message, tone });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setInlineToast(null), 2200);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (copySelectedTimerRef.current) window.clearTimeout(copySelectedTimerRef.current);
      if (copyExamTimerRef.current) window.clearTimeout(copyExamTimerRef.current);
    };
  }, []);

  const isFilterTHCS = isGradeTHCS(fGrade);
  const availableFilterSubjects = useMemo(() => getAvailableSubjects(fGrade), [fGrade]);
  const chapters = useMemo(() => {
    if (fGrade === 'ALL') return [];
    if (isFilterTHCS) return getCurriculumChapters(fGrade);
    if (fSub === 'ALL') return [];
    return getCurriculumChapters(fGrade, fSub);
  }, [fGrade, fSub, isFilterTHCS]);
  const lessons = useMemo(() => fChap !== 'ALL' ? (chapters.find(c => c.code === fChap)?.lessons || []) : [], [fChap, chapters]);

  const filteredQuestions = useMemo(() => {
    return questions.filter(q => {
      const qGrade = q.meta.grade === '0' ? '10' : q.meta.grade === '1' ? '11' : q.meta.grade === '2' ? '12' : q.meta.grade;
      const isQTHCS = isGradeTHCS(qGrade);
      if (fGrade !== 'ALL' && qGrade !== fGrade) return false;
      if (fSub !== 'ALL' && !isQTHCS && q.meta.subject !== fSub) return false;
      if (fChap !== 'ALL' && q.meta.chapter !== fChap) return false;
      if (fLes !== 'ALL' && q.meta.lesson !== fLes) return false;
      if (fForm !== 'ALL' && q.meta.form !== fForm) return false;
      if (fLevel !== 'ALL' && q.level !== fLevel) return false;
      if (fType !== 'ALL' && q.type !== fType) return false;
      if (searchTerm && !q.content.toLowerCase().includes(searchTerm.toLowerCase())) return false;
      return true;
    });
  }, [questions, fGrade, fSub, fChap, fLes, fForm, fLevel, fType, searchTerm]);

  const errorQuestions = useMemo(() => {
    return filteredQuestions.filter(q => {
        const v = validateQuestionWithFilters(q, { grade: 'ALL', subject: 'ALL', chapter: 'ALL', lesson: 'ALL', level: 'ALL' });
        return !q.isValidId || v.isMismatch;
    });
  }, [filteredQuestions]);

  const displayList = activeTab === 'NGANHANG' ? filteredQuestions : errorQuestions;
  const currentPreviewQ = useMemo(() => questions.find(q => q.uid === currentPreviewUid), [questions, currentPreviewUid]);
  
  useEffect(() => { 
    if (currentPreviewQ) setEditText(currentPreviewQ.fullCode); 
    else setEditText('');
  }, [currentPreviewQ]);

  const handleSaveEdit = () => {
    if (!currentPreviewUid) return;
    const parsed = parseLatex(editText);
    if (parsed.length === 0) return;
    setQuestions(prev => prev.map(q => q.uid === currentPreviewUid ? { ...parsed[0], uid: currentPreviewUid } : q));
    setIsEditMode(false);
  };

  const handleCopySelected = () => {
    if (selectedSourceUids.size === 0) return;
    const selected = questions.filter(q => selectedSourceUids.has(q.uid));
    const text = selected.map(q => q.fullCode).join('\n\n');
    navigator.clipboard.writeText(text);
    setCopiedSelected(true);
    if (copySelectedTimerRef.current) window.clearTimeout(copySelectedTimerRef.current);
    copySelectedTimerRef.current = window.setTimeout(() => setCopiedSelected(false), 1800);
    showToast(`Đã copy ${selected.length} câu đã chọn`);
  };

  const handleCopyAllExam = () => {
    if (examList.length === 0) return;
    navigator.clipboard.writeText(examList.map(q => q.fullCode).join('\n\n'));
    setCopiedExamAll(true);
    if (copyExamTimerRef.current) window.clearTimeout(copyExamTimerRef.current);
    copyExamTimerRef.current = window.setTimeout(() => setCopiedExamAll(false), 1800);
    showToast(`Đã copy ${examList.length} câu trong đề`);
  };

  const handleToggleSelect = (uid: string) => {
    setSelectedSourceUids(prev => {
      const n = new Set(prev);
      if (n.has(uid)) n.delete(uid);
      else n.add(uid);
      return n;
    });
  };

  const handleToggleAllVisible = () => {
    if (selectedSourceUids.size === displayList.length) {
      setSelectedSourceUids(new Set());
    } else {
      setSelectedSourceUids(new Set(displayList.map(q => q.uid)));
    }
  };

  const handleToggleExamSelect = (uid: string) => {
    setSelectedExamUids(prev => {
      const n = new Set(prev);
      if (n.has(uid)) n.delete(uid);
      else n.add(uid);
      return n;
    });
  };

  const handleStartDuplicateScan = async (threshold: number) => {
    setIsDupModalOpen(false);
    setIsScanning(true);

    try {
      await new Promise(resolve => setTimeout(resolve, 1500)); 
      const clean = (s: string) => s.toLowerCase().replace(/\\begin\{.*\}|\\end\{.*\}|%\[.*\]|\\choice|\\choiceTF|\\shortans|\\loigiai/g, '').replace(/\s+/g, '');
      const getBigrams = (s: string) => {
        const bigrams = new Set();
        for (let i = 0; i < s.length - 1; i++) bigrams.add(s.substring(i, i + 2));
        return bigrams;
      };
      const dice = (s1: string, s2: string) => {
        const b1 = getBigrams(s1);
        const b2 = getBigrams(s2);
        let intersect = 0;
        b1.forEach(bit => { if (b2.has(bit)) intersect++; });
        return (2 * intersect) / (b1.size + b2.size);
      };

      const duplicates = new Set<string>();
      const processed = displayList.map(q => ({ uid: q.uid, text: clean(q.content) }));

      for (let i = 0; i < processed.length; i++) {
        for (let j = i + 1; j < processed.length; j++) {
          const score = threshold === 1.0 
            ? (processed[i].text === processed[j].text ? 1 : 0)
            : dice(processed[i].text, processed[j].text);
          
          if (score >= threshold) {
            duplicates.add(processed[j].uid);
          }
        }
      }

      setSelectedSourceUids(duplicates);
      showToast(`Đã tích chọn ${duplicates.size} câu trùng lặp (${(threshold * 100).toFixed(0)}%)`);
    } catch (e) {
      showToast('Lỗi trong quá trình quét dữ liệu.', 'error');
    } finally {
      setIsScanning(false);
    }
  };

  const stats = useMemo(() => {
    const s: Record<QuestionType | 'Sum', number[]> = { C: [0,0,0,0,0], F: [0,0,0,0,0], S: [0,0,0,0,0], T: [0,0,0,0,0], Sum: [0,0,0,0,0] };
    examList.forEach(q => {
      const lvIdx = ['N', 'H', 'V', 'C'].indexOf(q.level);
      if (lvIdx !== -1 && s[q.type]) { s[q.type][lvIdx]++; s[q.type][4]++; s.Sum[lvIdx]++; s.Sum[4]++; }
    });
    return s;
  }, [examList]);

  return (
    <div className="flex flex-col h-full gap-4 text-slate-200 relative">
      {isRandomModalOpen && <RandomSelectionModal questions={questions} onClose={() => setIsRandomModalOpen(false)} onConfirm={(selected: any) => { setExamList([...examList, ...selected]); setIsRandomModalOpen(false); }} />}
      {isDupModalOpen && <DuplicateSettingsModal onClose={() => setIsDupModalOpen(false)} onStart={handleStartDuplicateScan} />}
      {isLoadModalOpen && <QuickLoadModal onClose={() => setIsLoadModalOpen(false)} onLoaded={(newQs: any) => setQuestions((prev: any) => [...prev, ...newQs])} onNotify={showToast} />}

      <div className="flex items-center gap-2 p-2 bg-[#1e293b]/60 rounded-2xl border border-slate-800 shadow-xl overflow-x-auto no-scrollbar shrink-0">
        <button 
          onClick={() => setShowFilters(!showFilters)} 
          className={`shrink-0 h-10 px-5 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 shadow-lg transition-all ${showFilters ? 'bg-blue-500 text-white' : 'bg-blue-600 hover:bg-blue-500 text-white'}`}
        >
          <Search size={16}/> Lọc
        </button>
        <button 
          onClick={() => setIsLoadModalOpen(true)}
          className="shrink-0 h-10 px-5 bg-blue-700 hover:bg-blue-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 transition-all shadow-lg active:scale-95"
        >
          <FileUp size={16}/> Nạp câu hỏi
        </button>
        <button 
          onClick={() => setIsDupModalOpen(true)}
          disabled={isScanning}
          className={`shrink-0 h-10 px-5 bg-transparent border border-amber-500/40 hover:bg-amber-500/10 text-amber-500 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 transition-all ${isScanning ? 'opacity-50 cursor-wait' : ''}`}
        >
          {isScanning ? <Loader2 size={16} className="animate-spin"/> : <Eraser size={16}/>}
          {isScanning ? 'Đang quét trùng...' : 'Lọc trùng nhanh'}
        </button>
        <div className="h-6 w-[1px] bg-slate-700 mx-1 shrink-0"></div>
        <button onClick={handleToggleAllVisible} className="shrink-0 h-10 px-5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 transition-all border border-slate-700/50">
          <CheckSquare size={16}/> {selectedSourceUids.size === displayList.length ? 'Bỏ chọn hết' : `Chọn hết (${displayList.length})`}
        </button>
        <button
          onClick={handleCopySelected}
          className={`shrink-0 h-10 px-5 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 transition-all border ${
            copiedSelected
              ? 'bg-emerald-600/20 text-emerald-300 border-emerald-500/50'
              : 'bg-slate-800 hover:bg-slate-700 text-emerald-400 border-slate-700/50'
          }`}
          disabled={selectedSourceUids.size === 0}
        >
          {copiedSelected ? <Check size={16} /> : <CopyIcon size={16} />}
          {copiedSelected ? 'Đã copy' : 'Copy đã chọn'}
        </button>
        <div className="h-6 w-[1px] bg-slate-700 mx-1 shrink-0"></div>
        <button onClick={() => setIsRandomModalOpen(true)} className="shrink-0 h-10 px-5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 shadow-lg shadow-indigo-900/20 transition-all active:scale-95">
          <Play size={16}/> Bốc tự động
        </button>
        <button onClick={() => setIsRandomModalOpen(true)} className="shrink-0 h-10 px-5 bg-transparent border border-orange-500/40 hover:bg-orange-500/10 text-orange-500 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 transition-all">
          <LayoutGrid size={16}/> Ma trận đề
        </button>
        <div className="flex-1 min-w-[20px]"></div>
        <button 
          onClick={() => { setExamList([...examList, ...questions.filter(q => selectedSourceUids.has(q.uid))]); setSelectedSourceUids(new Set()); }} 
          className="shrink-0 h-10 px-6 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 shadow-xl shadow-blue-900/30 transition-all active:scale-95 disabled:opacity-50"
          disabled={selectedSourceUids.size === 0}
        >
          <ArrowDownToLine size={18}/> Chọn vào đề
        </button>
        <button 
          onClick={() => onDelete(Array.from(selectedSourceUids))} 
          className="flex items-center gap-2 px-4 py-2 bg-rose-600/20 hover:bg-rose-600 text-rose-500 hover:text-white border border-rose-500/20 rounded-lg text-xs font-bold transition-all active:scale-95"
        >
          <Trash2 size={14}/> Xóa đã chọn
        </button>
      </div>

      {showFilters && (
        <div className="p-6 bg-[#1e293b] rounded-2xl border border-slate-700 shadow-2xl animate-in slide-in-from-top-4 duration-300">
           <div className="grid grid-cols-2 md:grid-cols-5 gap-5">
              <div className="space-y-1.5"><label className="text-[10px] font-black text-slate-500 uppercase ml-1 tracking-widest">Lớp</label>
                <select value={fGrade} onChange={e => setFGrade(e.target.value)} className="w-full bg-[#0f172a] border border-slate-700 rounded-lg px-3 py-2.5 text-xs font-bold text-white outline-none focus:border-blue-500 transition-all"><option value="ALL">Tất cả Lớp</option>{Object.entries(GRADE_MAP).map(([k, v]) => <option key={k} value={k === '0' ? '10' : k === '1' ? '11' : k === '2' ? '12' : k}>{v}</option>)}</select>
              </div>
              <div className="space-y-1.5"><label className="text-[10px] font-black text-slate-500 uppercase ml-1 tracking-widest">Phân môn</label>
                {isFilterTHCS ? (
                  <div className="w-full bg-[#0f172a]/60 border border-slate-700 rounded-lg px-3 py-2.5 text-xs font-bold text-slate-500">
                    Toán THCS
                  </div>
                ) : (
                  <select value={fSub} onChange={e => setFSub(e.target.value as any)} className="w-full bg-[#0f172a] border border-slate-700 rounded-lg px-3 py-2.5 text-xs font-bold text-white outline-none focus:border-blue-500 transition-all">
                    <option value="ALL">Tất cả Phân môn</option>
                    {availableFilterSubjects.map(s => <option key={s.code} value={s.code}>{s.title}</option>)}
                  </select>
                )}
              </div>
              <div className="space-y-1.5"><label className="text-[10px] font-black text-slate-500 uppercase ml-1 tracking-widest">Chương</label>
                <select value={fChap} onChange={e => setFChap(e.target.value)} className="w-full bg-[#0f172a] border border-slate-700 rounded-lg px-3 py-2.5 text-xs font-bold text-white outline-none truncate focus:border-blue-500 transition-all"><option value="ALL">Tất cả Chương</option>{chapters.map(c => <option key={c.code} value={c.code}>{c.title}</option>)}</select>
              </div>
              <div className="space-y-1.5"><label className="text-[10px] font-black text-slate-500 uppercase ml-1 tracking-widest">Bài học</label>
                <select value={fLes} onChange={e => setFLes(e.target.value)} className="w-full bg-[#0f172a] border border-slate-700 rounded-lg px-3 py-2.5 text-xs font-bold text-white outline-none focus:border-blue-500 transition-all"><option value="ALL">Tất cả Bài</option>{lessons.map(l => <option key={l.code} value={l.code}>{l.title}</option>)}</select>
              </div>
              <div className="space-y-1.5"><label className="text-[10px] font-black text-slate-500 uppercase ml-1 tracking-widest">Dạng bài</label>
                <select value={fForm} onChange={e => setFForm(e.target.value)} className="w-full bg-[#0f172a] border border-slate-700 rounded-lg px-3 py-2.5 text-xs font-bold text-white outline-none focus:border-blue-500 transition-all"><option value="ALL">Tất cả Dạng</option>{lessons.find(l => l.code === fLes)?.types?.map((t: any) => <option key={t.code} value={t.code}>{t.code} - {t.title}</option>)}</select>
              </div>
           </div>
           <div className="flex flex-wrap gap-5 mt-6 items-end">
              <div className="w-48 space-y-1.5"><label className="text-[10px] font-black text-slate-500 uppercase ml-1 tracking-widest">Mức độ</label>
                <select value={fLevel} onChange={e => setFLevel(e.target.value as any)} className="w-full bg-[#0f172a] border border-slate-700 rounded-lg px-3 py-2.5 text-xs font-bold text-white outline-none focus:border-blue-500 transition-all"><option value="ALL">Tất cả Mức</option>{Object.entries(LEVEL_MAP).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
              </div>
              <div className="w-48 space-y-1.5"><label className="text-[10px] font-black text-slate-500 uppercase ml-1 tracking-widest">Loại câu</label>
                <select value={fType} onChange={e => setFType(e.target.value as any)} className="w-full bg-[#0f172a] border border-slate-700 rounded-lg px-3 py-2.5 text-xs font-bold text-white outline-none focus:border-blue-500 transition-all"><option value="ALL">Tất cả Loại</option><option value="C">Trắc nghiệm (C)</option><option value="F">Đúng/Sai (F)</option><option value="S">Trả lời ngắn (S)</option><option value="T">Tự luận (T)</option></select>
              </div>
              <div className="flex-1 space-y-1.5"><label className="text-[10px] font-black text-slate-500 uppercase ml-1 tracking-widest">Tìm kiếm nội dung</label>
                <div className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={16}/><input type="text" placeholder="Tìm kiếm nội dung..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="w-full bg-[#0f172a] border border-slate-700 rounded-lg pl-10 pr-3 py-2.5 text-xs outline-none focus:border-blue-500/50 text-white" /></div>
              </div>
              <button onClick={() => { setFGrade('ALL'); setFSub('ALL'); setFChap('ALL'); setFLes('ALL'); setFForm('ALL'); setFLevel('ALL'); setFType('ALL'); setSearchTerm(''); }} className="h-[42px] px-6 bg-slate-700 hover:bg-slate-600 text-white rounded-lg flex items-center gap-2 text-[10px] font-black uppercase tracking-widest transition-all"><RotateCcw size={16}/> Đặt lại</button>
           </div>
        </div>
      )}

      <div className="flex-1 flex gap-4 min-h-0">
        <div className="flex-[7] bg-[#1e293b]/60 rounded-2xl border border-slate-800 flex flex-col overflow-hidden shadow-2xl">
          <div className="p-4 bg-slate-800/30 border-b border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Database size={18} className="text-blue-400"/>
              <h3 className="text-[11px] font-black text-white uppercase tracking-widest">DANH SÁCH NGÂN HÀNG ({filteredQuestions.length}) {isScanning && <span className="text-amber-500 animate-pulse">(Đang quét...)</span>}</h3>
            </div>
            <div className="flex bg-slate-950/50 p-1 rounded-xl border border-slate-800 shadow-inner">
               <button onClick={() => setActiveTab('NGANHANG')} className={`px-5 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all ${activeTab === 'NGANHANG' ? 'bg-blue-600 text-white shadow-lg' : 'text-slate-500 hover:text-slate-300'}`}>NGÂN HÀNG</button>
               <button onClick={() => setActiveTab('IDLOI')} className={`px-5 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all flex items-center gap-2 ${activeTab === 'IDLOI' ? 'bg-rose-600 text-white shadow-lg' : 'text-slate-500 hover:text-slate-300'}`}>ID LỖI {errorQuestions.length > 0 && <span className="w-2 h-2 bg-rose-500 rounded-full animate-pulse"></span>}</button>
            </div>
          </div>
          <div className="flex-1 overflow-auto custom-scrollbar">
            <table className="w-full text-left border-separate border-spacing-0 table-fixed">
              <thead className="sticky top-0 bg-[#1e293b] z-10 text-[9px] font-black text-slate-500 uppercase tracking-wider border-b border-slate-800">
                <tr>
                  <th className="p-3 w-[45px] text-center bg-[#1e293b]">
                    <button onClick={handleToggleAllVisible} className="hover:scale-110 transition-transform">
                      {selectedSourceUids.size === displayList.length && displayList.length > 0 ? <CheckSquare size={18} className="text-blue-400 mx-auto" /> : <Square size={18} className="text-slate-700 mx-auto" />}
                    </button>
                  </th>
                  <th className="p-3 w-[45px] text-center bg-[#1e293b]">TT</th>
                  <th className="p-3 w-[200px] bg-[#1e293b]">MÃ ID</th>
                  <th className="p-3 bg-[#1e293b]">CODE (TÓM TẮT)</th>
                  <th className="p-3 w-[60px] text-center bg-[#1e293b]">LOẠI</th>
                </tr>
              </thead>
              <tbody>
                {displayList.map((q, idx) => (
                    <tr 
                      key={q.uid} 
                      onClick={() => setCurrentPreviewUid(q.uid)} 
                      className={`border-b border-white/5 hover:bg-blue-600/10 cursor-pointer transition-colors ${
                        currentPreviewUid === q.uid ? 'bg-blue-600/15 border-blue-500/30' : ''
                      } ${selectedSourceUids.has(q.uid) ? 'bg-rose-500/5' : ''}`}
                    >
                      <td className="p-3 text-center">
                        <button onClick={(e) => { e.stopPropagation(); handleToggleSelect(q.uid); }}>
                          {selectedSourceUids.has(q.uid) ? <CheckIcon size={18} className="text-rose-500 mx-auto" /> : <Square size={18} className="text-slate-800 mx-auto" />}
                        </button>
                      </td>
                      <td className="p-3 text-center text-slate-600 font-mono text-[10px]">{idx + 1}</td>
                      <td className="p-3 font-mono text-[10px] font-bold text-blue-400/80 truncate whitespace-nowrap overflow-hidden pr-4">{q.idString}</td>
                      <td className="p-3 text-[11px] text-slate-400 truncate opacity-70 italic">"{q.content}"</td>
                      <td className="p-3 text-center"><span className={`px-2 py-0.5 rounded text-[10px] font-black ${q.type === 'C' ? 'text-emerald-400 bg-emerald-400/10' : q.type === 'F' ? 'text-amber-400 bg-amber-400/10' : q.type === 'S' ? 'text-cyan-400 bg-cyan-400/10' : 'text-purple-400 bg-purple-400/10'}`}>{q.type}</span></td>
                    </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="flex-[4] bg-[#1e293b]/60 rounded-2xl border border-slate-800 flex flex-col overflow-hidden shadow-2xl">
          <div className="p-4 bg-slate-800/30 border-b border-slate-800 flex items-center justify-between">
             <div className="flex items-center gap-2 text-orange-400"><Code size={18}/><h3 className="text-[11px] font-black uppercase tracking-widest">CHI TIẾT / EDIT</h3></div>
             <div className="flex gap-2">
                <button onClick={() => setIsEditMode(!isEditMode)} className={`px-5 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all ${isEditMode ? 'bg-orange-600 text-white shadow-lg' : 'bg-slate-800 text-slate-400 border border-slate-700'}`}>SỬA / EDIT</button>
                {isEditMode && <button onClick={handleSaveEdit} className="px-5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-[9px] font-black uppercase tracking-widest shadow-lg">LƯU LẠI</button>}
             </div>
          </div>
          <div className="flex-1 bg-[#0f172a]/40 p-5 relative">
            <textarea 
               readOnly={!isEditMode} 
               value={editText} 
               onChange={e => setEditText(e.target.value)} 
               className={`w-full h-full bg-transparent font-mono text-[13px] text-blue-100 leading-relaxed outline-none resize-none custom-scrollbar ${isEditMode ? 'text-white' : 'opacity-60'}`} 
               spellCheck={false} 
               placeholder="Nội dung LaTeX..." 
            />
            {!currentPreviewUid && <div className="absolute inset-0 flex flex-col items-center justify-center opacity-10 pointer-events-none"><FileText size={80}/><p className="text-[10px] font-black uppercase mt-4">Chọn câu hỏi để xem</p></div>}
          </div>
        </div>
      </div>

      <div className="flex gap-4 h-[260px] shrink-0">
        <div className="flex-[7] bg-[#1e293b]/60 rounded-2xl border border-slate-700 flex flex-col overflow-hidden shadow-xl">
           <div className="px-4 py-3 bg-slate-800/30 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2 text-indigo-400"><FileText size={16}/><span className="text-[11px] font-black uppercase tracking-widest text-slate-300">DANH SÁCH ĐỀ ĐANG SOẠN ({examList.length})</span></div>
              <div className="flex gap-2">
                 <button onClick={() => setSelectedExamUids(new Set(examList.map(q => q.uid)))} className="px-4 py-1.5 bg-slate-700 hover:bg-slate-600 text-white rounded-lg text-[10px] font-black border border-slate-600 flex items-center gap-2 transition-all"><CheckSquare size={14}/> Chọn hết</button>
                 <button
                   onClick={handleCopyAllExam}
                   disabled={examList.length === 0}
                   className={`px-4 py-1.5 rounded-lg text-[10px] font-black border flex items-center gap-2 transition-all disabled:opacity-50 ${
                     copiedExamAll
                       ? 'bg-emerald-600/25 text-emerald-300 border-emerald-500/50'
                       : 'bg-slate-700 hover:bg-slate-600 text-white border-slate-600'
                   }`}
                 >
                   {copiedExamAll ? <Check size={14} /> : <CopyIcon size={14} />}
                   {copiedExamAll ? 'Đã copy!' : 'Copy Tất cả'}
                 </button>
                 {onTransferToSorter && (
                   <button
                     onClick={() => onTransferToSorter(examList.map(q => q.fullCode).join('\n\n'))}
                     disabled={examList.length === 0}
                     className="px-4 py-1.5 bg-indigo-600/80 hover:bg-indigo-500 text-white rounded-lg text-[10px] font-black border border-indigo-500/50 flex items-center gap-2 transition-all disabled:opacity-50"
                     title="Chuyển toàn bộ đề đang soạn sang tab Sắp xếp LaTeX"
                   >
                     <ArrowUpDown size={14} /> Sắp xếp LaTeX
                   </button>
                 )}
                 <button onClick={() => { setExamList(prev => prev.filter(q => !selectedExamUids.has(q.uid))); setSelectedExamUids(new Set()); }} className="px-4 py-1.5 bg-rose-900/40 hover:bg-rose-600 text-rose-400 hover:text-white rounded-lg text-[10px] font-black border border-rose-500/20 transition-all flex items-center gap-2"><Trash size={14}/> Xóa câu chọn</button>
              </div>
           </div>
           <div className="flex-1 overflow-auto custom-scrollbar bg-slate-900/20">
             <table className="w-full text-left text-[11px] table-fixed border-separate border-spacing-0">
                <thead className="bg-slate-900 sticky top-0 z-10 shadow-sm">
                  <tr className="text-slate-600 text-[9px] font-black uppercase border-b border-slate-800">
                    <th className="p-3 w-[45px] text-center bg-slate-900">S</th>
                    <th className="p-3 w-[200px] bg-slate-900">MÃ ID</th>
                    <th className="p-3 w-[80px] text-center bg-slate-900">MỨC ĐỘ</th>
                    <th className="p-3 bg-slate-900">NỘI DUNG</th>
                  </tr>
                </thead>
                <tbody>
                  {examList.map(q => (
                    <tr key={q.uid} className="border-b border-slate-800/30 hover:bg-white/5 transition-colors">
                      <td className="p-3 text-center">
                        <button onClick={() => handleToggleExamSelect(q.uid)}>{selectedExamUids.has(q.uid) ? <CheckIcon size={18} className="text-blue-500 mx-auto" /> : <Square size={18} className="text-slate-800 mx-auto" />}</button>
                      </td>
                      <td className="p-3 font-mono text-[10px] text-indigo-400 font-bold whitespace-nowrap overflow-hidden pr-4">{q.idString}</td>
                      <td className="p-3 text-center font-bold text-slate-500 uppercase">{q.level}</td>
                      <td className="p-3 truncate opacity-60 italic">{q.content}</td>
                    </tr>
                  ))}
                </tbody>
             </table>
           </div>
        </div>
        <div className="flex-[3] bg-[#1e293b]/60 rounded-2xl border border-slate-700 flex flex-col overflow-hidden shadow-xl">
           <div className="px-4 py-3 bg-slate-800/30 border-b border-slate-800"><span className="text-[11px] font-black uppercase tracking-widest text-slate-300">THỐNG KÊ ĐỀ</span></div>
           <div className="flex-1 p-3 bg-[#0f172a]/50">
             <table className="w-full h-full text-[10px] border-collapse font-mono">
               <thead className="bg-slate-900/80 text-slate-600 text-[8px] font-black uppercase">
                 <tr><th className="p-1.5 border border-slate-800"></th><th className="p-1.5 border border-slate-800 text-emerald-500">TN</th><th className="p-1.5 border border-slate-800 text-amber-500">DS</th><th className="p-1.5 border border-slate-800 text-cyan-400">TLN</th><th className="p-1.5 border border-slate-800 text-purple-500">TL</th><th className="p-1.5 border border-slate-800 text-blue-500">Σ</th></tr>
               </thead>
               <tbody>
                 {[0,1,2,3].map((lv, i) => (<tr key={i}><td className="p-1.5 border border-slate-800 text-center text-slate-600 font-black">M{i+1}</td><td className="p-1.5 border border-slate-800 text-center">{stats.C[i]}</td><td className="p-1.5 border border-slate-800 text-center">{stats.F[i]}</td><td className="p-1.5 border border-slate-800 text-center">{stats.S[i]}</td><td className="p-1.5 border border-slate-800 text-center">{stats.T[i]}</td><td className="p-1.5 border border-slate-800 text-center text-blue-400/70 font-bold">{stats.Sum[i]}</td></tr>))}
                 <tr className="bg-blue-600/10 font-bold text-blue-400"><td className="p-1.5 border border-slate-800 text-center font-black">Σ</td><td className="p-1.5 border border-slate-800 text-center">{stats.C[4]}</td><td className="p-1.5 border border-slate-800 text-center">{stats.F[4]}</td><td className="p-1.5 border border-slate-800 text-center">{stats.S[4]}</td><td className="p-1.5 border border-slate-800 text-center">{stats.T[4]}</td><td className="p-1.5 border border-slate-800 text-center text-cyan-400">{stats.Sum[4]}</td></tr>
               </tbody>
             </table>
           </div>
        </div>
      </div>

      <div className="flex justify-between items-center px-6 py-4 bg-[#1e293b]/90 border border-slate-800 rounded-2xl shadow-inner shrink-0">
         <div className="flex items-center gap-4 min-w-0">
           <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">HỆ THỐNG QUẢN TRỊ NGÂN HÀNG V2.5</span>
           {inlineToast && (
             <span
               className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-[11px] font-bold border animate-in fade-in duration-200 ${
                 inlineToast.tone === 'error'
                   ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                   : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
               }`}
             >
               <Check size={12} /> {inlineToast.message}
             </span>
           )}
         </div>
         <div className="flex gap-8 items-center">
           <span className="text-slate-400 font-black text-[11px] uppercase tracking-widest">TỔNG KHO: <span className="text-blue-500 text-sm">{questions.length}</span></span>
           <span className="text-slate-400 font-black text-[11px] uppercase tracking-widest">PHÙ HỢP: <span className="text-emerald-500 text-sm">{displayList.length}</span></span>
         </div>
      </div>
    </div>
  );
};

export default ManageQuestions;
