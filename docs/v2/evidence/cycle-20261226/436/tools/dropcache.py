"""AFLDB-ISSUE-436: drop this cluster's own data files from the page cache (cluster stopped; no sudo)."""
import os, sys
n = b = 0
for d, _, fs in os.walk(sys.argv[1]):
    for f in fs:
        fd = os.open(os.path.join(d, f), os.O_RDONLY)
        os.fdatasync(fd)
        os.posix_fadvise(fd, 0, 0, os.POSIX_FADV_DONTNEED)
        b += os.fstat(fd).st_size; n += 1
        os.close(fd)
print(f"dropped {n} files {b} bytes")
