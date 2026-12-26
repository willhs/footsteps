"""Run an HTTP server on a background thread for a test."""
import socketserver
import threading

# shutdown() waits for the serving loop's next poll. The standard library polls every 0.5 s, so each test that starts a
# server would sleep up to that long on the way out; requests themselves wake the loop at once whatever the interval.
SHUTDOWN_POLL_S = 0.01


def serve_in_background(httpd: socketserver.BaseServer) -> None:
    threading.Thread(target=httpd.serve_forever, kwargs={"poll_interval": SHUTDOWN_POLL_S}, daemon=True).start()
