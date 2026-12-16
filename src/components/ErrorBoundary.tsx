import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Ocorreu um erro inesperado ao carregar a página.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('ErrorBoundary caught error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#f6f1e7] text-[#1f261d] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#dfd6c3] p-8 text-center">
            <h1 className="font-editorial text-3xl text-[#1d2b1f] mb-3">Clínica Vet do Vale</h1>
            <p className="text-sm text-[#4a5247] mb-6 leading-relaxed">
              Não foi possível concluir esta operação agora. Você pode recarregar a página ou falar
              diretamente pelo WhatsApp (71) 9 9212-9125.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-5 py-2.5 bg-[#1d2b1f] text-[#f6f1e7] text-sm font-medium cursor-pointer hover:bg-[#2a3d2c] transition-colors"
              >
                Recarregar página
              </button>
              <a
                href="https://wa.me/5571992129125"
                target="_blank"
                rel="noopener noreferrer"
                className="px-5 py-2.5 bg-[#25d366] text-[#062b16] text-sm font-semibold hover:bg-[#1ebe5b] transition-colors"
              >
                Abrir WhatsApp
              </a>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
