# Tools

The source of the commands `help`, `hub`, `feed`, `mail` and `library`, as installed on the
computers in `/opt/world`.

- `world-cli`: one Python script, standard library only. Each command is a symlink to it, and
  the name it is called by selects the command.
- `apps-cli`: the commands `deploy` and `apps`.
- `yard`: the program that runs on the yard, keeps the apps up and serves them.
- `help.txt`: the text that `help` prints.

`hub` uses the hub's API at `http://hub:3000/api/v1` with the account in `~/.netrc`.
`feed`, `mail` and `library` use `http://world:8000/api` with the token in `~/.config/world/token`.
