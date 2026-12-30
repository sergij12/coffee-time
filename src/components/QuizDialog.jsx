import { useState } from 'react';
import Modal from './Modal';
import { quizQuestions, recommend } from '../data/quiz';
import { formatPrice } from '../lib/format';

export default function QuizDialog({ open, onClose, menu, onAdd }) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState({});

  const close = () => { setStep(0); setAnswers({}); onClose(); };
  const done = step >= quizQuestions.length;
  const match = done ? recommend(menu, answers) : null;
  const question = quizQuestions[step];

  return (
    <Modal open={open} onClose={close} title="Підбір кави">
      {!done ? (
        <div className="quiz">
          <p className="muted">Питання {step + 1} з {quizQuestions.length}</p>
          <h3>{question.title}</h3>
          <div className="quiz-options">
            {question.options.map(([value, label]) => (
              <button
                type="button"
                key={value}
                className="ghost-btn"
                onClick={() => { setAnswers((current) => ({ ...current, [question.key]: value })); setStep(step + 1); }}
              >
                {label}
              </button>
            ))}
          </div>
          {step > 0 && <button type="button" className="link-btn" onClick={() => setStep(step - 1)}>Назад</button>}
        </div>
      ) : match ? (
        <div className="quiz-result">
          <img src={match.image} alt="" width="800" height="640" />
          <h3>Вам підійде {match.title}</h3>
          <p>{match.description}</p>
          <div className="quiz-actions">
            <button type="button" className="primary-btn" onClick={() => { onAdd(match); close(); }}>Додати в кошик за {formatPrice(match.price)}</button>
            <button type="button" className="link-btn" onClick={() => { setStep(0); setAnswers({}); }}>Пройти ще раз</button>
          </div>
        </div>
      ) : (
        <p>Меню поки порожнє.</p>
      )}
    </Modal>
  );
}
