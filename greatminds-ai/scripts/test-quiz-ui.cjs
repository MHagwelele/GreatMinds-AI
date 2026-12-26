const { readFileSync } = require('node:fs');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const vm = require('node:vm');
const model = require('../src/types/quiz.ts');

// Inspect the rendered component tree without booting a React Native application.
const appState = {
  palette: { blue: '#174BFF' },
  useApp: () => ({ colors: { bg: '#fff', card: '#fff', border: '#ddd' }, dark: false }),
};
const reactNative = {
  Image: 'Image', KeyboardAvoidingView: 'KeyboardAvoidingView', Modal: 'Modal', Pressable: 'Pressable',
  ScrollView: 'ScrollView', Text: 'Text', View: 'View', Platform: { OS: 'android' },
  StyleSheet: { create: styles => styles },
  Animated: { View: 'Animated.View', Value: class { interpolate() {} } },
};
const react = {
  useEffect() {},
  useReducer: (_, quiz, init) => [init(quiz), () => {}],
  useRef: current => ({ current }),
  useState: initial => [typeof initial === 'function' ? initial() : initial, () => {}],
};
function load(file, dependencies = {}) {
  const exports = {};
  const source = ts.transpileModule(readFileSync(file, 'utf8'), { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX,
  } }).outputText;
  vm.runInNewContext(source, { exports, Date, require: path => {
    if (path in dependencies) return dependencies[path];
    return ({
      react, 'react-native': reactNative, 'react-native-safe-area-context': { SafeAreaView: 'SafeAreaView' },
      'expo-router': { usePreventRemove() {} }, '@/state/app-state': appState, '@/types/quiz': model,
    })[path] ?? require(path);
  } });
  return exports;
}
const kit = load('src/components/ui-kit.tsx', { './display-text': require('../src/components/display-text.ts') });
const { ScenarioOverlay } = load('src/components/scenario-overlay.tsx', { '@/components/ui-kit': kit });
const attempt = load('src/logic/quiz-attempt.ts', { '../types/quiz': model });
const results = load('src/components/quiz-results.tsx', {
  './ui-kit': kit, '@/logic/quiz-attempt': attempt,
});
const { QuizPlayer } = load('src/components/quiz-player.tsx', {
  '@/components/ui-kit': kit, '@/components/scenario-overlay': { ScenarioOverlay },
  '@/services/quiz': {}, '@/services/attempts': {}, '@/services/attempt-draft': {}, '@/components/quiz-results': results, '@/logic/quiz-attempt': attempt,
});
function nodes(element) {
  if (Array.isArray(element)) return element.flatMap(nodes);
  if (!element || typeof element !== 'object') return [];
  if (typeof element.type === 'function') return nodes(element.type(element.props));
  return [element, ...nodes(element.props.children)];
}
function renderedText(element) {
  if (Array.isArray(element)) return element.map(renderedText).join('');
  if (typeof element === 'string' || typeof element === 'number') return String(element);
  return element?.props ? renderedText(element.props.children) : '';
}

test('scenario overlay reserves no space for absent or invalid media', () => {
  for (const imageReference of [undefined, null, '', 'file:///private']) {
    const quiz = model.parseQuiz({
      id: 'quiz', title: 'Quiz', durationSeconds: 60,
      scenarios: [{ id: 's', title: 'Story', description: 'The scenario stays visible.', imageReference }],
      questions: [{ id: 'q', prompt: 'Question', type: 'short-answer', correctAnswers: ['A'], explanation: 'Explanation' }],
    });
    const tree = nodes(ScenarioOverlay({ scenario: quiz.scenarios[0], introduction: true, onClose() {} }));
    assert.equal(tree.some(node => node.type === 'Image'), false);
    assert.ok(tree.some(node => node.type === 'Text' && renderedText(node) === 'The scenario stays visible.'));
  }
  const tree = nodes(ScenarioOverlay({
    scenario: { title: 'Story', description: 'Scenario', imageReference: 'https://example.com/photo.png' },
    introduction: false, onClose() {},
  }));
  const image = tree.find(node => node.type === 'Image');
  assert.equal(image.props.style.position, 'absolute');
  assert.equal(image.props.style.opacity, 0);
});

test('long Android quiz uses a bounded scroll area with the progress track and footer in their own layout slots', () => {
  const prompt = 'Read the problem and select the correct option. '.repeat(45).trim();
  const quiz = model.parseQuiz({
    id: 'quiz', title: 'Quiz', durationSeconds: 60,
    questions: [{ id: 'q', prompt, type: 'multiple-select',
      choices: [{ id: 'a', text: 'Network switch' }, { id: 'b', text: 'Ethernet cable' }],
      correctAnswers: ['a', 'b'], explanation: 'Explanation' }],
  });
  const outer = nodes(QuizPlayer({ quiz, onExit() {} }));
  const scroll = outer.find(node => node.type === 'ScrollView');
  assert.equal(scroll.props.style.flex, 1);
  const content = nodes(scroll.props.children);
  const progress = content.find(node => node.props.accessibilityRole === 'progressbar');
  const progressFrame = content.find(node => node.type === 'View' && node.props.style?.height === 6
    && nodes(node.props.children).some(child => child.props.accessibilityRole === 'progressbar'));
  assert.ok(progress && progressFrame);
  assert.ok(content.some(node => node.type === 'Text' && renderedText(node) === prompt && !node.props.numberOfLines));
  assert.ok(content.some(node => node.props.accessibilityLabel === 'Time remaining 1 minutes 0 seconds'));
  assert.ok(content.some(node => node.props.accessibilityLabel === 'Ethernet cable'));
  assert.equal(content.some(node => node.props.accessibilityRole === 'button' && renderedText(node) === 'Check Answer'), false);
  assert.ok(outer.some(node => node.props.accessibilityRole === 'button' && renderedText(node) === 'Check Answer'));
});

test('checked multi-select renders both correct options green and tells apart missed and wrong selections', () => {
  const quiz = model.parseQuiz({
    id: 'quiz', title: 'Quiz', durationSeconds: 60, questions: [{
      id: 'q', prompt: 'Which components are used?', type: 'multiple-select',
      choices: [{ id: 'switch', text: 'Network switch' }, { id: 'cable', text: 'Ethernet cable' }, { id: 'keyboard', text: 'Keyboard' }],
      correctAnswers: ['switch', 'cable'], explanation: 'The switch connects devices and cables carry data.',
    }],
  });
  const original = react.useReducer;
  try {
    react.useReducer = (reduce, value, init) => {
      const selected = reduce(init(value), { type: 'answer', answers: ['switch', 'keyboard'], now: Date.now() });
      return [reduce(selected, { type: 'check', now: Date.now() }), () => {}];
    };
    const tree = nodes(QuizPlayer({ quiz, onExit() {} }));
    const choice = label => tree.find(node => node.props.accessibilityLabel === label);
    const selected = choice('Network switch, Correct, selected');
    const missed = choice('Ethernet cable, Correct, missed');
    const wrong = choice('Keyboard, Incorrect, selected');
    assert.equal(selected.props.style.backgroundColor, '#E7F3E8');
    assert.equal(missed.props.style.backgroundColor, selected.props.style.backgroundColor);
    assert.notEqual(wrong.props.style.backgroundColor, selected.props.style.backgroundColor);
    assert.equal(missed.props.accessibilityState.checked, false);
    assert.ok(tree.some(node => node.type === 'Text' && renderedText(node) === 'Correct answers: Network switch, Ethernet cable'));
  } finally {
    react.useReducer = original;
  }
});
