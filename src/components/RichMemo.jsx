// 메모 입력칸: 굵게 / 글자 크기 / 글자 색 / 체크리스트. 기록 상세와 하루 메모가 같이 씁니다.
// 글이 바뀔 때마다 onChange(글자만, 서식 문서). 다른 기록·날짜로 바뀔 때는 key로 새로 만드세요.
import { useState } from 'react';
import { useEditor, useEditorState, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { TextStyle, Color, FontSize } from '@tiptap/extension-text-style';
import { TaskList, TaskItem } from '@tiptap/extension-list';
import { Placeholder } from '@tiptap/extensions';
import { docToText, initialDoc } from '../lib/memo.js';
import './RichMemo.css';

const SIZES = [11, 13, 16, 20]; // 두 번째가 기본 크기 (CSS 값 그대로)
const BASE = 1;
const COLORS = [null, 'time-01', 'time-15', 'time-10', 'time-06', 'time-04', 'text-disabled'];

export default function RichMemo({ value = '', doc, onChange, className = '' }) {
  const [colorOpen, setColorOpen] = useState(false);
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: false,
        blockquote: false,
        bulletList: false,
        orderedList: false,
        listItem: false,
        code: false,
        codeBlock: false,
        horizontalRule: false,
        link: false,
      }),
      TextStyle,
      Color,
      FontSize,
      TaskList,
      TaskItem.configure({ nested: true }),
      Placeholder.configure({ placeholder: '메모 입력' }),
    ],
    content: initialDoc(value, doc),
    onUpdate: ({ editor }) => {
      const json = editor.getJSON();
      onChange(docToText(json), json);
    },
  });

  const state = useEditorState({
    editor,
    selector: ({ editor }) => ({
      bold: editor?.isActive('bold'),
      task: editor?.isActive('taskList'),
      color: editor?.getAttributes('textStyle').color ?? null,
      size: parseInt(editor?.getAttributes('textStyle').fontSize, 10) || null,
    }),
  });

  if (!editor) return null;

  function step(direction) {
    const index = state.size ? SIZES.indexOf(state.size) : BASE;
    const next = Math.min(Math.max((index < 0 ? BASE : index) + direction, 0), SIZES.length - 1);
    const chain = editor.chain().focus();
    if (next === BASE) chain.unsetFontSize().run();
    else chain.setFontSize(`${SIZES[next]}px`).run();
  }

  const button = (label, title, onClick, active = false) => (
    <button
      type="button"
      className={`rich-memo-button${active ? ' is-active' : ''}`}
      title={title}
      aria-label={title}
      aria-pressed={active}
      // 누를 때 글자 선택이 풀리지 않게
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
    >
      {label}
    </button>
  );

  return (
    <div className={`rich-memo ${className}`}>
      <div className="rich-memo-toolbar">
        {button(<b>B</b>, '굵게 (Ctrl+B)', () => editor.chain().focus().toggleBold().run(), state.bold)}
        {button('A−', '글자 작게', () => step(-1))}
        {button('A+', '글자 크게', () => step(1))}
        {button(
          <span className="rich-memo-color-icon" style={{ borderColor: state.color ?? 'var(--text-main)' }}>A</span>,
          '글자 색',
          () => setColorOpen((open) => !open),
          colorOpen
        )}
        {button('☑', '체크리스트', () => editor.chain().focus().toggleTaskList().run(), state.task)}
      </div>

      {colorOpen && (
        <div className="rich-memo-colors">
          {COLORS.map((name) => (
            <button
              key={name ?? 'default'}
              type="button"
              className="rich-memo-swatch"
              aria-label={name ? `글자 색 ${name}` : '기본 색'}
              title={name ? '' : '기본 색'}
              style={{ background: `var(--${name ?? 'text-main'})` }}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                const chain = editor.chain().focus();
                if (name) chain.setColor(`var(--${name})`).run();
                else chain.unsetColor().run();
                setColorOpen(false);
              }}
            />
          ))}
        </div>
      )}

      <EditorContent editor={editor} className="rich-memo-content" />
    </div>
  );
}
