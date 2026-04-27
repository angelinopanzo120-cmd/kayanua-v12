import NextAuth from 'next-auth';

declare module 'next-auth' {
  interface Session {
    user: {
      id: string;
      email: string;
      nome: string;
      role: string;
      empresaId: string;
      empresaNome?: string;
      avatar?: string;
    };
  }

  interface User {
    id: string;
    email: string;
    nome: string;
    role: string;
    empresaId: string;
    empresaNome?: string;
    avatar?: string;
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    id?: string;
    role?: string;
    empresaId?: string;
    empresaNome?: string;
    avatar?: string;
  }
}
