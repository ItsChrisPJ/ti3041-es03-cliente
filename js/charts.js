/**
 * Dynamic Data Visualization Module (Chart.js 4.4.7 - ES04)
 * Renderiza y actualiza en tiempo real graficos interactivos vinculados a /api/contactos/stats/
 */

class AgendaCharts {
  constructor(handlers = {}) {
    this.onCategorySelect = handlers.onCategorySelect || (() => {});
    this.categoryChart = null;
    this.providerChart = null;
  }

  render(stats) {
    if (typeof window.Chart === 'undefined' || !stats) return;

    this.renderCategoryChart(stats.categorias_ia || {});
    this.renderProviderAndPriorityChart(stats.proveedores || {}, stats.prioridades_ia || {});
  }

  renderCategoryChart(categorias) {
    const canvas = document.getElementById('chart-categories');
    const loader = document.getElementById('chart-categories-loader');
    const emptyEl = document.getElementById('chart-categories-empty');
    if (!canvas) return;

    const labelsMap = [
      { key: 'Academico', label: 'Académico', color: '#22d3ee' },
      { key: 'Profesional', label: 'Profesional', color: '#fbbf24' },
      { key: 'Personal', label: 'Personal', color: '#a855f7' },
      { key: 'Soporte', label: 'Soporte', color: '#10b981' },
      { key: 'Sin Clasificar', label: 'Sin Clasificar', color: '#64748b' },
    ];

    const values = labelsMap.map((item) => categorias[item.key] || 0);
    const total = values.reduce((acc, v) => acc + v, 0);

    if (loader) loader.classList.add('d-none');

    if (total === 0) {
      canvas.classList.add('d-none');
      if (emptyEl) emptyEl.classList.remove('d-none');
      return;
    }

    canvas.classList.remove('d-none');
    if (emptyEl) emptyEl.classList.add('d-none');

    if (this.categoryChart) {
      this.categoryChart.data.datasets[0].data = values;
      this.categoryChart.update();
      return;
    }

    this.categoryChart = new window.Chart(canvas.getContext('2d'), {
      type: 'doughnut',
      data: {
        labels: labelsMap.map((i) => i.label),
        datasets: [
          {
            data: values,
            backgroundColor: labelsMap.map((i) => i.color),
            borderColor: '#0b0914',
            borderWidth: 2,
            hoverOffset: 8,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '62%',
        onClick: (event, elements) => {
          if (elements && elements.length > 0) {
            const idx = elements[0].index;
            const selectedKey = labelsMap[idx].key;
            this.onCategorySelect(selectedKey);
          }
        },
        plugins: {
          legend: {
            position: 'right',
            labels: {
              color: '#cbd5e1',
              font: { family: 'Outfit', size: 12 },
              boxWidth: 12,
              padding: 12,
            },
          },
          tooltip: {
            backgroundColor: 'rgba(11, 9, 20, 0.95)',
            borderColor: 'rgba(251, 191, 36, 0.4)',
            borderWidth: 1,
            titleColor: '#fbbf24',
            bodyColor: '#f1f5f9',
            callbacks: {
              label: (ctx) => {
                const val = ctx.parsed || 0;
                const pct = total > 0 ? Math.round((val / total) * 100) : 0;
                return ` ${ctx.label}: ${val} contactos (${pct}%)`;
              },
            },
          },
        },
      },
    });
  }

  renderProviderAndPriorityChart(proveedores, prioridades) {
    const canvas = document.getElementById('chart-providers');
    const loader = document.getElementById('chart-providers-loader');
    const emptyEl = document.getElementById('chart-providers-empty');
    if (!canvas) return;

    const labels = ['Gmail', 'Outlook/Hot', 'INACAP', 'Otros', 'Prio. Alta', 'Prio. Media', 'Prio. Baja'];
    const values = [
      proveedores.gmail || 0,
      proveedores.outlook || 0,
      proveedores.inacap || 0,
      proveedores.otros || 0,
      prioridades.alta || 0,
      prioridades.media || 0,
      prioridades.baja || 0,
    ];
    const colors = [
      'rgba(34, 211, 238, 0.78)',
      'rgba(59, 130, 246, 0.78)',
      'rgba(244, 63, 94, 0.78)',
      'rgba(148, 163, 184, 0.78)',
      'rgba(251, 191, 36, 0.85)',
      'rgba(168, 85, 247, 0.78)',
      'rgba(16, 185, 129, 0.78)',
    ];

    const total = values.reduce((acc, v) => acc + v, 0);
    if (loader) loader.classList.add('d-none');

    if (total === 0) {
      canvas.classList.add('d-none');
      if (emptyEl) emptyEl.classList.remove('d-none');
      return;
    }

    canvas.classList.remove('d-none');
    if (emptyEl) emptyEl.classList.add('d-none');

    if (this.providerChart) {
      this.providerChart.data.datasets[0].data = values;
      this.providerChart.update();
      return;
    }

    this.providerChart = new window.Chart(canvas.getContext('2d'), {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Contactos',
            data: values,
            backgroundColor: colors,
            borderRadius: 8,
            borderSkipped: false,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: 'rgba(11, 9, 20, 0.95)',
            borderColor: 'rgba(34, 211, 238, 0.4)',
            borderWidth: 1,
            titleColor: '#22d3ee',
            bodyColor: '#f1f5f9',
          },
        },
        scales: {
          x: {
            ticks: { color: '#94a3b8', font: { family: 'JetBrains Mono', size: 10 } },
            grid: { display: false },
          },
          y: {
            beginAtZero: true,
            ticks: { stepSize: 1, color: '#94a3b8', font: { family: 'JetBrains Mono', size: 11 } },
            grid: { color: 'rgba(255, 255, 255, 0.06)' },
          },
        },
      },
    });
  }
}

window.AgendaCharts = AgendaCharts;
