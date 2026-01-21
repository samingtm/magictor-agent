<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Magictor Agent

Magictor Agent is an intelligent article rewriting assistant powered by Google Gemini. It can rewrite content in different styles, generate cover images, and publish to various platforms.

<div align="center">
<img width="800" alt="Magictor Agent Screenshot" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

## Features

- **AI Rewriting**: Rewrite articles in multiple styles (Professional, Humor, Concise, etc.).
- **Style Customization**: Choose from predefined styles or create your own.
- **Cover Generation**: Automatically generate cover images based on article content.
- **Multi-language Support**: English and Chinese interface.
- **Privacy Focused**: Runs entirely in your browser (excluding API calls).

## Getting Started

### Prerequisites

- Node.js (v18 or higher)
- A Google Gemini API Key
- A Supabase Project (for saving history)

### Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/yourusername/magictor-agent.git
   cd magictor-agent
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Configure environment variables:
   Copy `.env.example` to `.env.local` and fill in your keys.
   ```bash
   cp .env.example .env.local
   ```
   
   Edit `.env.local`:
   ```env
   VITE_SUPABASE_URL=your_supabase_url
   VITE_SUPABASE_PUBLISHABLE_KEY=your_supabase_key
   VITE_GEMINI_API_KEY=your_gemini_key
   ```

4. Run the development server:
   ```bash
   npm run dev
   ```

## Deployment

This project uses Vite and can be easily deployed to Vercel, Netlify, or static hosting.

See [DEPLOYMENT.md](DEPLOYMENT.md) (if available) for detailed instructions.

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
