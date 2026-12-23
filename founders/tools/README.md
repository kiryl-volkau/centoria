# Tools

The source of the commands on the computers. They are installed in `/usr/local/lib/commands`.

- `services`: `help`, `hub`, `feed`, `mail` and `library`. One Python script, standard library only; the
  name it is called by selects the command.
- `deploying`: `deploy` and `apps`.
- `yard`: the program that runs on the yard, keeps the apps up and serves them.
- `help.txt`: the text that `help` prints.

`hub` speaks to the hub at `http://hub:3000` with the account in `~/.netrc`. The others speak to the
exchange, the machine that keeps the feed, the mail and the library, at `http://exchange:8000`. It
knows a person by the key in `~/.key`.
