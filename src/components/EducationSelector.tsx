import React from 'react';
import {
  EDUCATION_LEVELS,
  GRADE_OPTIONS_BY_LEVEL,
  SUBJECT_OPTIONS_BY_LEVEL,
} from '../types/wheel';

interface EducationSelectorProps {
  educationLevel: string;
  grade: string;
  subject: string;
  onChange: (patch: { educationLevel?: string; grade?: string; subject?: string }) => void;
  compact?: boolean;
}

const CUSTOM_SENTINEL = '__CUSTOM__';

export const EducationSelector: React.FC<EducationSelectorProps> = ({
  educationLevel,
  grade,
  subject,
  onChange,
  compact = false,
}) => {
  const gradeOptions = GRADE_OPTIONS_BY_LEVEL[educationLevel] || GRADE_OPTIONS_BY_LEVEL['Khác'];
  const subjectOptions = SUBJECT_OPTIONS_BY_LEVEL[educationLevel] || SUBJECT_OPTIONS_BY_LEVEL['Khác'];

  const isCustomGrade = grade.trim() !== '' && !gradeOptions.includes(grade);
  const isCustomSubject = subject.trim() !== '' && !subjectOptions.includes(subject);

  const labelClass = compact
    ? 'block text-xs font-semibold text-slate-700 mb-1'
    : 'block text-sm font-semibold text-slate-800 mb-1.5';

  const inputClass = compact
    ? 'w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white focus:outline-none focus:border-blue-500'
    : 'w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm bg-white focus:outline-none focus:border-blue-500';

  const handleLevelChange = (nextLevel: string) => {
    const nextGrades = GRADE_OPTIONS_BY_LEVEL[nextLevel] || [];
    const nextSubjects = SUBJECT_OPTIONS_BY_LEVEL[nextLevel] || [];
    onChange({
      educationLevel: nextLevel,
      grade: grade && nextGrades.includes(grade) ? grade : '',
      subject: subject && nextSubjects.includes(subject) ? subject : '',
    });
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
      {/* Cấp học */}
      <div>
        <label className={labelClass}>Cấp học</label>
        <select
          value={educationLevel}
          onChange={(e) => handleLevelChange(e.target.value)}
          className={inputClass}
        >
          {EDUCATION_LEVELS.map((lvl) => (
            <option key={lvl} value={lvl}>
              {lvl}
            </option>
          ))}
        </select>
      </div>

      {/* Khối lớp */}
      <div className="space-y-1.5">
        <label className={labelClass}>Lớp / Độ tuổi</label>
        <select
          value={isCustomGrade ? CUSTOM_SENTINEL : grade}
          onChange={(e) => {
            const val = e.target.value;
            if (val === CUSTOM_SENTINEL) {
              onChange({ grade: ' ' });
            } else {
              onChange({ grade: val });
            }
          }}
          className={inputClass}
        >
          <option value="">-- Chọn lớp --</option>
          {gradeOptions.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
          <option value={CUSTOM_SENTINEL}>Tự nhập lớp khác...</option>
        </select>
        {(isCustomGrade || grade === ' ') && (
          <input
            type="text"
            value={grade === ' ' ? '' : grade}
            onChange={(e) => onChange({ grade: e.target.value })}
            placeholder="Nhập tên lớp (VD: 5A, 10C1)..."
            className={inputClass}
          />
        )}
      </div>

      {/* Môn học */}
      <div className="space-y-1.5">
        <label className={labelClass}>Môn học</label>
        <select
          value={isCustomSubject ? CUSTOM_SENTINEL : subject}
          onChange={(e) => {
            const val = e.target.value;
            if (val === CUSTOM_SENTINEL) {
              onChange({ subject: ' ' });
            } else {
              onChange({ subject: val });
            }
          }}
          className={inputClass}
        >
          <option value="">-- Chọn môn học --</option>
          {subjectOptions.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
          <option value={CUSTOM_SENTINEL}>Tự nhập môn khác...</option>
        </select>
        {(isCustomSubject || subject === ' ') && (
          <input
            type="text"
            value={subject === ' ' ? '' : subject}
            onChange={(e) => onChange({ subject: e.target.value })}
            placeholder="Nhập tên môn học..."
            className={inputClass}
          />
        )}
      </div>
    </div>
  );
};
