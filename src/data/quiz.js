import { isDrink } from '../lib/format';

export const quizQuestions = [
  { key: 'temperature', title: 'Гаряча чи холодна?', options: [['hot', 'Гаряча'], ['iced', 'Холодна']] },
  { key: 'milk', title: 'З молоком?', options: [['milk', 'Так, з молоком'], ['black', 'Ні, чорна']] },
  { key: 'strength', title: 'Яку міцність любите?', options: [['soft', 'М’яку'], ['strong', 'Насичену']] },
];

const milkWords = ['молоко', 'вершки'];

// Підбираємо напій за відповідями: спершу температура, далі молоко, далі міцність.
// Радимо лише напої, які зараз є в наявності.
export function recommend(menu, answers) {
  const drinks = menu.filter((item) => isDrink(item) && item.available !== false);
  if (!drinks.length) return null;
  const score = (item) => {
    let points = 0;
    const hasMilk = (item.ingredients || []).some((part) => milkWords.some((word) => part.toLowerCase().includes(word)));
    if (item.type === answers.temperature) points += 4;
    if ((answers.milk === 'milk') === hasMilk) points += 2;
    const strong = /еспресо|ристрето|флет|американо|колд/i.test(item.title);
    if ((answers.strength === 'strong') === strong) points += 1;
    return points + Number(item.rating || 0) / 10;
  };
  return [...drinks].sort((a, b) => score(b) - score(a))[0];
}
