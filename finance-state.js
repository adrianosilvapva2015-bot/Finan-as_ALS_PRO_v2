// finance-state.js
const FinanceState = {
    state: {
        accounts: [],
        cards: [],
        transactions: [],
        currentMonth: new Date().toISOString().slice(0, 7),
        transactionFilter: 'all'
    },

    // Carrega o estado do localStorage
    load() {
        const savedState = localStorage.getItem('financeAppV6_state');
        if (savedState) {
            const parsed = JSON.parse(savedState);
            this.state.accounts = parsed.accounts || [];
            this.state.cards = parsed.cards || [];
            this.state.transactions = parsed.transactions || [];
            this.state.currentMonth = parsed.currentMonth || new Date().toISOString().slice(0, 7);
            this.state.transactionFilter = parsed.transactionFilter || 'all';
        }
    },

    // Salva o estado no localStorage
    save() {
        localStorage.setItem('financeAppV6_state', JSON.stringify(this.state));
    },

    // Gera um ID único
    generateId() {
        return crypto.randomUUID();
    },

    // Formata moeda
    formatCurrency(number) {
        return number.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    },

    // Formata data
    formatDate(isoString) {
        const date = new Date(isoString);
        return date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' });
    },

    // Obtém o nome da fonte (conta ou cartão)
    getSourceName(id, type) {
        const source = (type === 'account') ? 
            this.state.accounts.find(a => a.id === id) : 
            this.state.cards.find(c => c.id === id);
        return source ? source.name : 'Origem desconhecida';
    },

    // Calcula o saldo total
    calculateTotalBalance() {
        return this.state.accounts.reduce((total, acc) => total + this.calculateAccountBalance(acc.id), 0);
    },

    // Calcula o saldo de uma conta
    calculateAccountBalance(accountId) {
        const account = this.state.accounts.find(a => a.id === accountId);
        if (!account) return 0;
        let balance = account.balance;
        this.state.transactions.forEach(t => {
            if (t.sourceId === accountId) {
                if (t.type === 'receita') balance += t.amount;
                if (t.type === 'despesa') balance -= t.amount;
            }
        });
        return balance;
    },

    // Calcula a fatura do cartão
    calculateCardInvoice(cardId) {
        const card = this.state.cards.find(c => c.id === cardId);
        if (!card) return { current: 0, next: 0, totalSpent: 0, percent: 0 };
        const closingDate = this.getClosingDate(card.closingDay);
        let current = 0, next = 0, totalSpent = 0;
        this.state.transactions.forEach(t => {
            if (t.type === 'cartao' && t.sourceId === cardId) {
                totalSpent += t.amount;
                if (!t.paid) {
                    const tDate = new Date(t.date);
                    if (tDate <= closingDate) current += t.amount;
                    else next += t.amount;
                }
            }
        });
        return { current, next, totalSpent, percent: (totalSpent / card.limit) * 100 };
    },

    // Obtém a data de fechamento
    getClosingDate(closingDay) {
        const today = new Date();
        const currentDay = today.getDate(), currentMonth = today.getMonth(), currentYear = today.getFullYear();
        if (currentDay <= closingDay) {
            return new Date(currentYear, currentMonth - 1, closingDay, 23, 59, 59);
        } else {
            return new Date(currentYear, currentMonth, closingDay, 23, 59, 59);
        }
    },

    // Obtém detalhes da transação
    getTransactionDetails(t) {
        let sign = '', color = 'text-gray-800', sourceName = '';
        if (t.type === 'receita') {
            sign = '+'; color = 'text-green-600';
            sourceName = this.getSourceName(t.sourceId, 'account');
        } else if (t.type === 'despesa') {
            sign = '-'; color = 'text-red-600';
            sourceName = this.getSourceName(t.sourceId, 'account');
        } else if (t.type === 'cartao') {
            sign = '-'; color = t.paid ? 'text-gray-500' : 'text-blue-600';
            sourceName = `(Cartão: ${this.getSourceName(t.sourceId, 'card')})`;
        }
        return { sign, color, sourceName };
    },

    // Calcula totais mensais
    calculateMonthlyTotals() {
        const currentMonth = this.state.currentMonth;
        let income = 0;
        let expenses = 0;

        this.state.transactions.forEach(t => {
            if (t.date.startsWith(currentMonth)) {
                if (t.type === 'receita') {
                    income += t.amount;
                } else if (t.type === 'despesa' || (t.type === 'cartao' && !t.paid)) {
                    expenses += t.amount;
                }
            }
        });

        return {
            income,
            expenses,
            balance: income - expenses
        };
    }
};