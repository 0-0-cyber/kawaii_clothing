document.getElementById('shindan-form').addEventListener('submit', function(event) {
    event.preventDefault();

    let jiraiScore = 0;
    let ryosanScore = 0;

    const q1 = document.querySelector('input[name="q1"]:checked')?.value;
    const q2 = document.querySelector('input[name="q2"]:checked')?.value;

    if (q1 === 'jirai') {
        jiraiScore++;
    } else if (q1 === 'ryosan') {
        ryosanScore++;
    }

    if (q2 === 'jirai') {
        jiraiScore++;
    } else if (q2 === 'ryosan') {
        ryosanScore++;
    }

    let resultPage = '';
    if (jiraiScore > ryosanScore) {
        resultPage = 'result_jirai.html';
    } else if (ryosanScore > jiraiScore) {
        resultPage = 'result_ryosan.html';
    } else {
        resultPage = 'result_ryosan.html'; // 同点の場合は量産型に
    }

    window.location.href = resultPage;
});