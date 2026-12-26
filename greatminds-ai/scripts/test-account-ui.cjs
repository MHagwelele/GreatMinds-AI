// Render the real route and screen components with a fixture identity and host controls.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');

function component(file, dependencies, dev = true) {
  const source = ts.transpileModule(readFileSync('src/app/' + file + '.tsx', 'utf8'), {
    compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
  }).outputText;
  const exports = {};
  vm.runInNewContext(source, { exports, __DEV__:dev, require: id => dependencies[id] || require(id) });
  return exports.default;
}

const content = ({ children }) => children;
const title = ({ title }) => React.createElement('span', null, title);
const kit = {
  Button: title, Card: content, ChoiceCard: title, Header: title, Label: content,
  ScreenContainer: ({ children, footer }) => React.createElement('main', null, children, footer),
  TextField: ({ label }) => React.createElement('label', null, label), ProgressIndicator: () => null,
};

test('route guards expose the correct screens while loading, signed out, onboarding and returning', () => {
  let state;
  const Stack = Object.assign(content, {
    Protected: ({ guard, children }) => guard ? children : null,
    Screen: ({ name }) => React.createElement('i', null, name),
  });
  const dependencies = {
    '@/components/development-preview': { DevelopmentPreview: () => 'Development preview' },
    'expo-router': { Stack }, 'expo-status-bar': { StatusBar: () => null },
    'react-native-safe-area-context': { SafeAreaProvider: content },
    '@/state/app-state': { AppProvider: content, useApp: () => state }, '@/components/ui-kit': kit,
  };
  const Layout = component('_layout', dependencies);
  const ReleaseLayout = component('_layout', dependencies, false);
  function routes(options) {
    state = { ready: true, colors: {}, ...options };
    return renderToStaticMarkup(React.createElement(Layout));
  }
  assert.equal(routes({preview:true}), 'Development preview');
  assert.doesNotMatch(renderToStaticMarkup(React.createElement(ReleaseLayout)), /Development preview/);
  assert.match(routes({ready:false}), /Opening your learning space/);
  assert.doesNotMatch(routes({accountError:'Connection interrupted'}), /<i>/);
  assert.match(routes({}), /<i>auth<\/i>/);
  assert.doesNotMatch(routes({}), /history|onboarding|tabs/);
  assert.equal(routes({identity:'first',complete:false}), '<i>onboarding</i>');
  const restored = routes({identity:'returning',complete:true});
  assert.match(restored, /^<i>\(tabs\)<\/i>/);
  assert.match(restored, /<i>history<\/i>/);
  assert.doesNotMatch(restored, /<i>auth<\/i>/);
});

test('onboarding resumes at the persisted subject selection step and profile editing can start at the name', () => {
  let params = {};
  const profile = { step:3, displayName:'Learner', goals:['Prepare for exams'], subjectIds:[], tools:[], subjects:[] };
  const Onboarding = component('onboarding', {
    'expo-router': { useLocalSearchParams: () => params }, '@/components/ui-kit':kit,
    '@/components/quiz-dropdown': {}, '@/state/app-state': { useApp: () => ({ preferences:profile }) },
    '@/services/account':{}, '@/services/catalogue':{}, '@/types/curriculum':{},
  });
  assert.match(renderToStaticMarkup(React.createElement(Onboarding)), /Which subjects do you study/);
  params = { step:'0' };
  assert.match(renderToStaticMarkup(React.createElement(Onboarding)), /Display name/);
});
