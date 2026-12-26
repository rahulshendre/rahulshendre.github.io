// The last line of the page: how many people were here and how many times the ball was kicked. counter/worker.js keeps the numbers.
// If it does not answer, the line stays hidden.
{
  const SERVER = 'https://count.rahulshendre.com', line = document.querySelector('.seen'), today = new Date().toDateString();
  // A browser is one visitor a day. One that keeps nothing counts each time, and the server has its own limit.
  const been = () => { try { return localStorage.visit === today; } catch { return false; } };
  async function ask(what) {
    try {
      const answer = await fetch(`${SERVER}/${what}`, { method: what ? 'POST' : 'GET' });
      if (!answer.ok) return;
      if (what === 'visit') try { localStorage.visit = today; } catch {}
      const { visits, kicks } = await answer.json();
      line.children[0].textContent = `visitor no. ${visits.toLocaleString('en')}`;
      line.children[1].textContent = kicks > 1 ? `ball kicked ${kicks.toLocaleString('en')} times` : '';
      kick.total = kicks;
      line.hidden = !visits;
    } catch {}
  }
  ask(been() ? '' : 'visit');
  addEventListener('kicked', () => ask('kick'));
}
