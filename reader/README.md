# Lose Your Faith reader

A local open model (Qwen 2.5 7B, through Ollama) that reads typed answers the matcher is unsure of.
The site works without it. When it is up, the site asks it only about hard-to-read answers.

- `setup.sh` checks the hardware, installs Docker if needed, starts the containers, pulls the model and runs `test.sh`.
- The reader listens on `127.0.0.1:8080` only. Tailscale Funnel publishes it over HTTPS.
- Nothing posted to it is logged or stored. It accepts requests only from loseyourfaith.com, rate-limits each visitor, and caps its queue.
- To use another model: put `MODEL=name` in `.env` and run `docker compose exec ollama ollama pull name && docker compose up -d`.
