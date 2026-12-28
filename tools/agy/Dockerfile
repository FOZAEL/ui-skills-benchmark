# Makes pages with Gemini through the Antigravity CLI. There is no browser in here on purpose, the same as for the other models.
#   docker build -t arena-agy -f tools/agy/Dockerfile .
FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends bash ca-certificates curl git python3 unzip xz-utils dbus gnome-keyring libsecret-1-0 libcap2-bin && rm -rf /var/lib/apt/lists/*
# The keyring that holds the sign-in would ask for a right that containers do not have, and does not need it.
RUN setcap -r /usr/bin/gnome-keyring-daemon || true
COPY tools/agy/get-skills.sh /tmp/
RUN bash /tmp/get-skills.sh /skills && chmod -R a+rX,go-w /skills
RUN mkdir -p /auth /runs && chown node:node /auth /runs
USER node
# Google's own installer. It puts agy in ~/.local/bin.
RUN curl -fsSL https://antigravity.google/cli/install.sh | bash
ENV PATH=/home/node/.local/bin:$PATH
COPY tools/make-page.sh tools/plan.json /arena/tools/
COPY tools/agy/one.sh tools/agy/run.sh tools/agy/guard.py /arena/tools/agy/
VOLUME /auth
ENTRYPOINT ["bash", "/arena/tools/agy/run.sh"]
