// Optional rendered UI check. See PHASE2-FINAL-REPORT.md for browser prerequisites.
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
async function run() {
    const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, headless: true });
    try {
        for (const [width, height, colorScheme] of [[320, 568, 'dark'], [412, 915, 'light']]) {
            const page = await browser.newPage({ viewport: { width, height }, colorScheme });
            page.setDefaultTimeout(12000);
            const btn = name => page.getByRole('button', { name, exact: true });
            await page.goto(new URL('/quiz', process.env.EXPO_TEST_ORIGIN || 'http://127.0.0.1:8094').href, { timeout: 120000 });
            await page.waitForFunction(() => document.querySelector('input') && Object.keys(document.querySelector('input')).some(k => k.startsWith('__reactFiber')));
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
            await page.route('**/quiz/evaluate', async route => {
                gradingCalls++;
                assert.deepEqual(route.request().postDataJSON(), { quizId: 'qa', attempt: 1, questionId: 'q4', answers: [answer] });
                await release;
                if (width === 412) return route.abort('failed');
                await route.fulfill({ json: { isCorrect: false, isPartiallyCorrect: true, marksAwarded: 1, maximumMarks: 2,
                    feedback, explanation: 'A half is one of two equal parts.', acceptedAnswer: 'Divide into two equal groups.', confidence: 0.96, requiresReview: false } });
            });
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
                await route.fulfill({ json: { id: 'qa', title: 'Practice quiz', durationSeconds: 300, questions, scenarios: ['one', 'two'].map(id => ({ id, title: 'Reading ' + id, description: 'Read the measurements carefully. '.repeat(45) })) } });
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
                if (i === 0)
                    assert.equal(await page.getByRole('radio', { name: /Correct, missed/ }).count(), 1);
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
            assert.equal(gradingCalls, width === 412 ? 2 : 1);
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
