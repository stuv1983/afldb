# c1227 stream 351: an ordinary, unprivileged container that holds a software-emulated machine (QEMU TCG; no /dev/kvm, no device, no added capability).
# BASE is the Ubuntu 24.04 userland already on the DEV host (the pinned base of d4p4 and qbs). The kernel is only unpacked, never installed.
ARG BASE
FROM $BASE
ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update && apt-get install -y --no-install-recommends qemu-system-x86 e2fsprogs openssh-client netcat-openbsd && mkdir /k && cd /k \
 && K=$(apt-cache depends linux-image-virtual | sed -n 's/.*Depends: \(linux-image-6[^ ]*\)/\1/p' | head -1) && apt-get download "$K" && dpkg-deb -x ./linux-image-*.deb /k/x \
 && mv /k/x/boot/vmlinuz-* /k/vmlinuz && chmod 0644 /k/vmlinuz && echo "$K" > /k/name && rm -rf /k/x /k/*.deb /var/lib/apt/lists/*
COPY vm.sh guest-scen guest-sd /c1227/
RUN chmod 0755 /c1227/*
ENTRYPOINT ["/bin/bash", "/c1227/vm.sh"]
