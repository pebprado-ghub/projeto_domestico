# Despensa — Gerenciador de compras e despensa

Aplicação web para registrar compras (QR do cupom fiscal + código de barras dos produtos) e controlar o estoque da despensa, com alertas de quantidade mínima e validade.

## Stack

- Next.js 16 (App Router)
- React 19 + TypeScript
- Tailwind CSS 4 + componentes no estilo shadcn
- Supabase (Auth + PostgreSQL)
- Leitura de códigos via câmera (`html5-qrcode`)

## Configuração

### 1. Supabase

1. Crie um projeto no [Supabase](https://supabase.com).
2. Em **Authentication → Users**, crie um usuário (e-mail + senha) para login.
3. No **SQL Editor**, execute o arquivo `supabase/schema.sql`.
4. Copie a URL e a chave `anon` do projeto.

### 2. Variáveis de ambiente

```bash
cp .env.local.example .env.local
```

Preencha `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

### 3. Rodar localmente

```bash
npm install
npm run dev
```

Abra [http://localhost:3000](http://localhost:3000) e entre com o usuário criado no Supabase.

## Funcionalidades (v1)

| Área | Descrição |
|------|-----------|
| **Nova compra** | Escaneia QR da NFC-e e códigos de barras; ao salvar, atualiza lotes na despensa |
| **Compras** | Histórico de compras registradas |
| **Despensa** | Estoque por produto, alertas de mínimo e validade; ajuste manual (+/−) |
| **Produtos** | Editar nome, categoria, unidade e quantidade mínima |

## Paleta

Identidade visual própria (âmbar/ardósia), inspirada no layout com sidebar do projeto imobiliária, sem reutilizar as cores verdes da imobiliária.

## HTTPS e câmera

O navegador só libera a câmera em contexto seguro (`https://` ou `localhost`). Em produção, use HTTPS.

## Próximos passos sugeridos

- Importar itens automaticamente a partir da consulta pública da NFC-e
- App mobile / PWA
- Lista de compras planejada
