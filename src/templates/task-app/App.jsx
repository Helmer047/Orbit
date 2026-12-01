import React, { useMemo, useState } from "react";
import { Check, Circle, Plus, Search, Sparkles, Trash2 } from "lucide-react";

const seed = [
  { id: 1, title: "制定上线检查清单", done: true, priority: "High" },
  { id: 2, title: "检查移动端体验", done: false, priority: "Medium" },
  { id: 3, title: "邀请首批体验用户", done: false, priority: "Low" },
];

function readTasks() {
  try {
    const saved = JSON.parse(localStorage.getItem("orbit-demo-tasks")) || seed;
    const originalTitles = {
      "Define the launch checklist": "制定上线检查清单",
      "Review the mobile experience": "检查移动端体验",
      "Invite the first five testers": "邀请首批体验用户",
    };
    return saved.map((task) => ({ ...task, title: originalTitles[task.title] || task.title }));
  } catch {
    return seed;
  }
}

export default function App() {
  const [tasks, setTasks] = useState(readTasks);
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");

  const save = (next) => {
    setTasks(next);
    localStorage.setItem("orbit-demo-tasks", JSON.stringify(next));
  };

  const addTask = (event) => {
    event.preventDefault();
    if (!draft.trim()) return;
    save([...tasks, { id: Date.now(), title: draft.trim(), done: false, priority: "Medium" }]);
    setDraft("");
  };

  const visible = useMemo(
    () => tasks.filter((task) => task.title.toLowerCase().includes(query.toLowerCase())),
    [query, tasks],
  );
  const completed = tasks.filter((task) => task.done).length;
  const progress = tasks.length ? Math.round((completed / tasks.length) * 100) : 0;

  return (
    <main className="app-shell">
      <header>
        <div className="brand"><Sparkles size={18} /> 轻舟任务</div>
        <div className="date">专注工作区</div>
      </header>

      <section className="hero">
        <div>
          <span className="eyebrow">今日重点</span>
          <h1>让重要的事稳步前进。</h1>
          <p>把注意力留给今天真正重要的任务。</p>
        </div>
        <div className="progress-card">
          <strong>{progress}%</strong>
          <span>已完成 {completed} / {tasks.length} 项任务</span>
          <div className="track"><i style={{ width: progress + "%" }} /></div>
        </div>
      </section>

      <section className="workspace">
        <div className="toolbar">
          <div className="search"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索任务" /></div>
          <span>{visible.length} 项任务</span>
        </div>

        <form onSubmit={addTask}>
          <input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="接下来要完成什么？" />
          <button><Plus size={17} /> 添加任务</button>
        </form>

        <div className="tasks">
          {visible.map((task) => (
            <article key={task.id} className={task.done ? "done" : ""}>
              <button className="check" aria-label={task.done ? "标记为未完成" : "标记为已完成"} onClick={() => save(tasks.map((item) => item.id === task.id ? { ...item, done: !item.done } : item))}>
                {task.done ? <Check size={16} /> : <Circle size={16} />}
              </button>
              <div><strong>{task.title}</strong><span className={"priority " + task.priority.toLowerCase()}>{({ High: "高优先级", Medium: "中优先级", Low: "低优先级" })[task.priority] || task.priority}</span></div>
              <button className="trash" aria-label="删除任务" onClick={() => save(tasks.filter((item) => item.id !== task.id))}><Trash2 size={16} /></button>
            </article>
          ))}
          {!visible.length && <div className="empty">没有符合搜索条件的任务。</div>}
        </div>
      </section>
    </main>
  );
}
