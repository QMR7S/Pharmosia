# Candidate only; not a deployment image. Build from an explicitly supplied,
# digest-pinned Debian base, then scan in a network-disabled non-root sandbox.
ARG SCANNER_BASE
FROM ${SCANNER_BASE}
RUN apt-get update && apt-get install -y --no-install-recommends python3 clamav ffmpeg ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && mkdir -p /opt/pharmosia /var/lib/clamav \
    && chmod 0755 /opt/pharmosia /var/lib/clamav
COPY --chown=0:0 --chmod=0444 scan.py scan_large.py verify_object.py integrity_local_service.py large_scan_local_service.py /opt/pharmosia/
ENV PYTHONDONTWRITEBYTECODE=1 TMPDIR=/tmp HOME=/tmp
USER 65532:65532
WORKDIR /opt/pharmosia
ENTRYPOINT ["/usr/bin/python3","/opt/pharmosia/scan.py"]
