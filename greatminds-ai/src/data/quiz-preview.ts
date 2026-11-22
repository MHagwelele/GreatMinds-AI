import { parseQuiz } from '@/types/quiz';

// Explicit development preview only; never used as a generation fallback.
export function quizPreview(scenarioBased: boolean) {
  return parseQuiz({
    id: 'development-preview', title: 'Development sample • Science', durationSeconds: 300,
    scenarios: scenarioBased ? [{ id: 'water', title: 'School Water Project', description: 'Your school has been experiencing water shortages, especially during the dry season. The learner council is considering a rainwater harvesting system to collect and store rainwater from the school roofs for cleaning, gardening and other school activities. The tank will be covered and maintained regularly. The council needs to decide how to use the stored water responsibly and how to reduce waste. Use your knowledge of water resources to answer the questions that follow.' }, { id: 'garden', title: 'The School Garden', description: 'A class compares two garden beds. One bed has compost mixed into the soil; the other does not. Both beds receive the same amount of water and sunlight. Learners record plant growth each week to investigate the effect of compost.' }] : [],
    questions: [
      { id: 'q1', type: 'multiple-choice', prompt: 'Why could stored rainwater help the school during dry periods?', choices: [{ id: 'a', text: 'It increases rainfall.' }, { id: 'b', text: 'It provides water collected during rainy periods.' }, { id: 'c', text: 'It removes every need for other water sources.' }], correctAnswers: ['b'], explanation: 'Harvesting stores rainwater for later use. A suitable tank can provide water when rain is scarce.', ...(scenarioBased ? { scenarioId: 'water' } : {}) },
      { id: 'q2', type: 'multiple-select', prompt: 'Which actions help conserve the stored water?', choices: [{ id: 'a', text: 'Repair leaking taps.' }, { id: 'b', text: 'Leave taps running.' }, { id: 'c', text: 'Use only the water needed for each task.' }], correctAnswers: ['a', 'c'], explanation: 'Repairing leaks and using only what is needed both reduce water waste.', ...(scenarioBased ? { scenarioId: 'water' } : {}) },
      { id: 'q3', type: 'true-false', prompt: scenarioBased ? 'Both garden beds should receive the same amount of water for a fair comparison.' : 'When comparing compost-treated and untreated garden beds, both should receive the same amount of water for a fair comparison.', choices: [{ id: 'true', text: 'True' }, { id: 'false', text: 'False' }], correctAnswers: ['true'], explanation: 'Keeping water and sunlight the same helps isolate the effect of compost.', ...(scenarioBased ? { scenarioId: 'garden' } : {}) },
      { id: 'q4', type: 'short-answer', prompt: 'What is the process by which liquid water changes into water vapour?', choices: [], correctAnswers: ['evaporation'], explanation: 'Evaporation is the change from liquid water to water vapour.' },
    ],
  });
}
