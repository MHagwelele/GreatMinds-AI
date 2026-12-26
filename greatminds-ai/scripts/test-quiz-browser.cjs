// Optional rendered UI check. Use synthetic service URLs and the setup in docs/PHASE-3-COMPLETION.md.
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { gradeQuestion, applyEvaluation } = require('../src/types/quiz.ts');
async function run() {
    const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, headless: true });
    try {
        for (const [width, height, colorScheme] of [[320, 568, 'dark'], [412, 915, 'light']]) {
            const page = await browser.newPage({ viewport: { width, height }, colorScheme });
            page.setDefaultTimeout(12000);
            const btn = name => page.getByRole('button', { name, exact: true });
            const origin = process.env.EXPO_TEST_ORIGIN || 'http://127.0.0.1:8094';
            const user = '00000000-0000-4000-8000-000000000001';
            const offering = '00000000-0000-4000-8000-000000000002';
            let profile = {learner_id:user,level_code:null,onboarding_complete:false,preferences:{displayName:'Learner'},learner_subjects:[]};
            const emptySummary = { xp:0,level:1,remaining:100,step:100,completed:0,streak:0,longest:0,recent:[],achievements:[],subjects:[] };
            let googleChallenge, exchanged = 0, signups = 0;
            await page.route('**/auth/v1/**', async route => {
                const url = new URL(route.request().url());
                if (url.pathname.endsWith('/settings')) return route.fulfill({json:{external:{google:true}}});
                if (url.pathname.endsWith('/authorize')) {
                    googleChallenge = url.searchParams.get('code_challenge');
                    const callback = new URL(url.searchParams.get('redirect_to'));
                    assert.equal(callback.origin, origin);
                    callback.searchParams.set('code','browser-fixture');
                    return route.fulfill({status:302,headers:{location:callback.href}});
                }
                if (url.searchParams.get('grant_type') === 'pkce') {
                    const body = route.request().postDataJSON();
                    assert.equal(body.auth_code,'browser-fixture');
                    assert.equal(createHash('sha256').update(body.code_verifier).digest('base64url'), googleChallenge);
                    exchanged++;
                }
                if (url.pathname.endsWith('/signup')) signups++;
                return route.fulfill({json:{user:{id:user},access_token:'fixture-access',refresh_token:'fixture-refresh',expires_in:3600}});
            });
            await page.route('**/rest/v1/**', route => {
                const path = new URL(route.request().url()).pathname;
                const rpc = path.split('/').pop();
                let value;
                if (rpc === 'learner_profiles') value=profile ? [profile] : [];
                else if (rpc === 'current_academic_levels') value=[{level_code:'form-2',label:'Form 2',system_code:'zm-cbc',stage:'ordinary',quiz_ready:false}];
                else if (rpc === 'current_subject_offerings') value=[{offering_id:offering,subject_name:'Mathematics',pathway_name:null,edition:'General practice'}];
                else if (rpc === 'current_quiz_topics') value=[];
                else if (rpc === 'learning_summary') value=emptySummary;
                else if (rpc === 'save_learning_profile') {
                    const p=route.request().postDataJSON();
                    profile={learner_id:user,level_code:p.selected_level,onboarding_complete:p.completed,preferences:p.settings,learner_subjects:p.selected_subjects.map(offering_id=>({offering_id}))};
                    value=null;
                } else throw new Error('Unexpected request '+rpc);
                return route.fulfill({json:value});
            });
            await page.goto(new URL('/history', origin).href,{timeout:120000});
            await btn('Development preview').click();
            await btn('Try sample question').click();
            await page.getByRole('checkbox', { name: /provides water/ }).click();
            await btn('Check answer').click();
            await page.getByText('Correct',{exact:true}).waitFor();
            await btn('Exit preview').click();
            assert.equal(exchanged + signups, 0);
            await btn('I already have an account').click();
            await btn('Continue with Google').click();
            await page.getByLabel('Display name').waitFor();
            assert.equal(exchanged,1);
            assert.equal(await page.getByLabel('Display name').inputValue(),'Learner');
            await page.reload();
            await page.getByLabel('Display name').waitFor();
            await btn('Sign out').click();
            await btn('Get started').click();
            await page.getByText('Welcome to your learning space', {exact:true}).waitFor();
            await btn('Create my account').click();
            await btn('Continue with Google').waitFor();
            await page.getByLabel('Name or nickname').fill('Learner');
            await page.getByLabel('Email address',{exact:true}).fill('learner@example.test');
            await page.getByLabel('Password',{exact:true}).fill('synthetic-password');
            await page.getByLabel('Confirm password',{exact:true}).fill('synthetic-password');
            const passwordField = page.getByLabel('Password', {exact:true});
            assert.equal(await passwordField.evaluate(input => input.type), 'password');
            await btn('Show password').click();
            assert.equal(await passwordField.evaluate(input => input.type), 'text');
            await btn('Hide password').click();
            assert.equal(await passwordField.evaluate(input => input.type), 'password');
            await page.getByLabel('Confirm password',{exact:true}).fill('mismatch');
            await btn('Create account').click();
            await page.getByText(/passwords do not match/i).waitFor();
            assert.equal(signups,0);
            await page.getByLabel('Confirm password',{exact:true}).fill('synthetic-password');
            await btn('Create account').click();
            await page.getByLabel('Display name').fill('Learner');
            await btn('Continue').click();
            for (const label of ['Form 2','Prepare for exams','Mathematics']) {
                await page.getByRole('checkbox',{name:new RegExp(label)}).click();
                await btn('Continue').click();
            }
            await btn('Continue').click();
            await btn('Save learning profile').click();
            await page.waitForURL('**/home', { timeout: 30000 });
            await page.getByRole('button',{name:/Mathematics/}).click();
            if (width === 412)
                await page.addStyleTag({ content: '[dir="auto"] { font-size: 125% !important; }' });
            await page.getByPlaceholder('What would you like to practise?').fill('Fractions');
            await btn('GO').click();
            let calls = 0;
            let gradingCalls = 0;
            let finishCheck;
            const release = new Promise(resolve => { finishCheck = resolve; });
            const answer = 'I divide the total into equal groups.';
            const feedback = 'You identified equal sharing. Include the number of groups.';
            let issued;
            let original;
            await page.route('**/quiz/answer', async route => {
                const {questionId,answers}=route.request().postDataJSON();
                const question=original.questions.find(q=>q.id===questionId);
                let grade=gradeQuestion(question,answers);
                if (questionId==='q4') {
                    gradingCalls++;
                    await release;
                    grade=applyEvaluation(grade,{ ...grade,isCorrect:false,isPartiallyCorrect:width===320,
                      marksAwarded:width===320 ? 1:0,maximumMarks:2,requiresReview:width===412,
                      confidence:width===320 ? 0.96:0,feedback,acceptedAnswer:question.correctAnswers[0] });
                }
                issued.answers[questionId]=answers;
                issued.checked[questionId]=grade;
                await route.fulfill({json:grade});
            });
            await page.route('**/quiz/finish',route=>route.fulfill({ json:{ ...issued,quiz:original,completed:new Date().toISOString(),xp:0 } }));
            await page.route('**/quiz/retry',route=>route.fulfill({ json:{ ...issued,attemptId:'retry-fixture',number:2,checked:{},answers:{} } }));
            await page.route('**/quiz', async (route) => {
                const input = route.request().postDataJSON();
                calls++;
                const questions = Array.from({ length: input.questionCount }, (_, i) => ({
                    id: 'q' + i, type: 'multiple-choice', subject: input.subject, topic: input.topic, difficulty: input.difficulty,
                    prompt: 'Which value is half of ' + (2 * i + 2) + '?', choices: [{ id: 'a', text: String(i + 1) }, { id: 'b', text: String(i + 2) }],
                    correctAnswers: ['a'], explanation: 'Divide the given value by two.', scenarioId: i < 2 ? 'one' : 'two'
                }));
                questions[4] = { ...questions[4], type: 'short-answer', prompt: 'Explain what half of a group means.',
                    rubric: { criteria: ['Identify equal sharing.', 'Specify two groups.'], allowPartial: true, caseSensitive: false },
                    choices: [], correctAnswers: ['Divide into two equal groups.'], explanation: 'A half is one of two equal parts.' };
                original={id:'qa',title:'Practice quiz',durationSeconds:300,questions,scenarios:['one','two'].map(id=>({id,title:'Reading '+id,description:'Read the measurements carefully. '.repeat(45)}))};
                issued={attemptId:'attempt-fixture',number:1,started:new Date().toISOString(),elapsed:null,completed:null,xp:0,answers:{},checked:{},
                  quiz:{ ...original,questions:questions.map(q=>({...q,explanation:'',correctAnswers:[],rubric:undefined})) }};
                await route.fulfill({json:issued});
            });
            await page.getByRole('radio', { name: '5', exact: true }).click();
            await btn('Generate Quiz').click();
            await btn('Begin answering').click();
            if (width === 320)
                await page.getByRole('button', { name: 'Quit', exact: true }).focus();
            const progress = await page.getByRole('progressbar').boundingBox();
            const question = await page.getByText('Which value is half of 2?', { exact: true }).boundingBox();
            assert.ok(question.y - progress.y < 180);
            assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
            for (let i = 0; i < 5; i++) {
                if (i === 2)
                    await btn('Begin answering').click();
                if (i === 4) await page.getByRole('textbox').fill(answer);
                else await page.getByRole('radio').nth(i === 0 ? 1 : 0).click();
                if (i === 0) {
                    await btn('Read scenario again').click();
                    await btn('Back to question').click();
                }
                await btn('Check Answer').click();
                if (i === 4) {
                    await btn('Checking answer...').waitFor();
                    assert.ok(await btn('Checking answer...').isDisabled());
                    assert.ok(!(await page.getByRole('textbox').isEditable()));
                    finishCheck();
                    await page.getByText(width === 412 ? 'Needs review' : 'Partially correct', { exact: true }).waitFor();
                    if (width === 320) await page.getByText(feedback, { exact: true }).waitFor();
                }
                if (i === 0) {
                    const missed = page.getByRole('radio', { name: /Correct, missed/ });
                    await missed.waitFor();
                    assert.equal(await missed.count(), 1);
                }
                if (i === 1) {
                    await btn('Previous question').click();
                    await btn('Next').click();
                }
                await btn(i === 4 ? 'See results' : 'Next').click();
            }
            await page.getByText(width === 412 ? 'You scored 3 out of 4.' : 'You scored 4 out of 6.').waitFor();
            await btn('Review Answers').click();
            await page.getByText('Your answer: 2', { exact: true }).first().waitFor();
            await page.getByText('Your answer: ' + answer, { exact: true }).waitFor();
            await page.getByText(width === 412 ? 'Marks pending' : '1 / 2 marks', { exact: true }).waitFor();
            if (width === 320) await page.getByText(feedback, { exact: true }).waitFor();
            assert.equal(gradingCalls, 1);
            await btn('Back to results').click();
            if (width === 412) {
                await btn('New Quiz').click();
                await btn('GO').waitFor();
                assert.equal(calls, 1);
                console.log('PASS', width, height, colorScheme, 'larger text, unavailable evaluator, provisional results and review');
                continue;
            }
            await btn('Retry Quiz').click();
            await btn('Begin answering').click();
            await btn('Quit').click();
            await btn('Keep going').click();
            await btn('Quit').click();
            await btn('Quit Quiz').click();
            await btn('GO').waitFor();
            assert.equal(calls, 1);
            console.log('PASS', width, height, colorScheme, 'partial credit, scenario, results, review, retry and quit');
        }
    }
    finally {
        await browser.close();
    }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
