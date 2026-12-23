# D-R2 provider re-check: is any candidate now documented as host-local storage? (c24, stream K, 24 Dec 2026)

**Research only. This is not an owner decision.** No provider was contacted, no account was opened and nothing was bought.
Sources are the providers' own public pages and their public, unauthenticated APIs, read on **24 Dec 2026 between 07:08 and
07:24 AEDT** (2026-12-23T20:08Z–20:24Z). Extracts, hashes of the full responses and the verbatim Vultr text are in
[`sources/provider-recheck-20261224.json`](sources/provider-recheck-20261224.json). It starts from the accepted c23b comparison
([`../../cycle-20261223b/dr2/PROVIDER-COMPARISON.md`](../../cycle-20261223b/dr2/PROVIDER-COMPARISON.md)) and repeats none of it
without new evidence. Q1–Q7 are unchanged (QUALIFY-OFFHOST §1 and the owner's 5 Dec decision, quoted in
`../../cycle-20261223/351/D-R2-ASSESSMENT.md` §1). **"NVMe" or "SSD" is never read as proof of host-local storage** (owner §9).

## 0. Answer

1. **New: Vultr now says in its own published documentation that local instance storage is on the instance's physical host.**
   [V13] (published 2026-11-27, updated 2026-12-11; read 24 Dec), verbatim:

   > "Local instance storage typically offers the lowest latency because it resides on the same physical host as your Vultr
   > instances. However, it is ephemeral, meaning the data is lost when the instance is deleted or rebuilt."
   >
   > "Vultr Block Storage, by contrast, is built on a distributed network storage architecture that balances latency with
   > durability and persistence. Latency is higher than local instance storage due to network traversal, …"

   - It is a statement about **where** the disk is ("the same physical host"), set against network storage. It does not rest on
     a media word. "Typically" qualifies the latency, not the location.
   - We read the API label `local_storage` as the article's "local instance storage"; **Vultr does not state that
     equivalence.** The API, read again today [V1]: `vc2-1c-1gb` has `storage_type`
     `local_storage` (25 GB, `disk_type` `SSD`, US$5.00 a month), and it is available in `mel`. The API keeps other families
     apart as `block_storage` or `local_and_block_storage`.
   - On 23 Dec, Vultr's Q2 was COND because the strongest wording found ("directly attached to the instance" [V3]) "does not
     literally say a disk in the hypervisor host, not network block storage". **[V13] now says that the generic class
     ("local instance storage") is on the instance's physical host.** It is generic: it does not name `vc2-1c-1gb` or Melbourne. The plan link is our reading of the API label (above).
   - **What changes:** the documentary basis for Q2 at Vultr is no longer only an adjective. **What does not change:** Q2 is
     still proved in the record by `findmnt`/`lsblk` on M (every mount local, no attached volume, no network filesystem), plus
     the provider wording. W1 (a written answer for this plan and this city) is **needed for an unconditional Q2**, because
     only it binds [V13] to the exact plan. Whether [V13] plus the API label is enough without a W1 reply remains **the owner's backup-independence
     judgement, NOT made here**. It is now a judgement about a clear published statement, not about an ambiguous one.
     Nothing in QUALIFY-OFFHOST is relaxed.
2. **The strongest option against Q1–Q7 is a physical server.** A dedicated machine has no hypervisor, so Q1 is "M is a physical
   machine". Its disks are inside it, so `lsblk` on M shows the real drive models and serials. A VPS cannot show that
   (D-R2-ASSESSMENT §0: in-guest output cannot tell host-local from network block storage).
   - **Vultr Bare Metal `vbm-6c-32gb`, Melbourne:** 6 cores (E-2286G), 32 GB, **2 × 960 GB SSD**, US$185 a month, offered in
     `mel` and `syd` [V14].
     - About AUD 285.18 ex GST and AUD 313.70 incl. GST, at the RBA rate of 23 Dec (1 USD = AUD 1.5415).
     - It has the same noVNC console as Cloud Compute [V15], so Q6 is unchanged.
     - It is about 37 times the VPS's price.
   - **OVHcloud dedicated servers, Sydney:** 41 plan codes in datacentre `syd`. The cheapest monthly no-commitment price in the
     public AU catalogue is 219.49 (`24adv01-v3-syd`, ADVANCE-1) [O3]. GST treatment is not confirmed. Its console and
     account controls were not assessed. Sydney is not Melbourne (X2).
   - A physical server is **not needed** to meet Q2 as written; it is the strongest form of it. Cost and proportionality are
     the owner's call. Nothing is bought.
3. **Best value that can qualify: unchanged, Vultr Cloud Compute `vc2-1c-1gb`, Melbourne.** [V13] strengthens it.
   Runbook [A](RUNBOOK-A-PREFERRED.md) builds it. Its §14 covers the bare-metal variant as a short list of differences.
4. **Alternative: Akamai Cloud (Linode) `g6-nanode-1`, Melbourne `au-mel`.** Runbook [B](RUNBOOK-B-ALTERNATIVE.md) builds
   it. **This changes the c23b order**, which ranked BinaryLane second. The reasons:
   - BinaryLane still documents nothing about where its disks are.
   - Its Port Blocking keeps outbound TCP 22 closed until a business-day account review completes [S8]. Over 25 Dec–1 Jan
     that puts Q7 on an unbounded critical path.
   - Akamai documents its maintenance best of the three (7 days' notice for power off/on [L3]).
   - Akamai's disk-encryption page adds indirect host evidence. Verbatim [L10]: "During migration, a new disk is created on the
     destination host. … The new disk is encrypted if the destination host has disk encryption enabled."

   It still does not say the disk is never network storage, so **W1 stays required for Linode** before the plan is chosen.
   BinaryLane remains a documented third choice, with its differences listed in runbook B §12.
5. **Unchanged:**
   - **BinaryLane:** the VPS page still says only "NVME Storage" and "Redundant storage" [S1]; W1 still blocks the plan
     choice. Today's support articles say only that migration time "depends mostly on the size of the server's storage" and
     that servers in different regions "cannot share a host node" [S16]. That is not a storage-location statement.
   - **OVHcloud VPS (Sydney):** the page now loads. Its storage note is verbatim "The storage is of NVMe type, except in Local
     Zones which use NAS storage" [O2]. That describes the media, not the location: N/A for Q2 without W1.
   - **AWS Lightsail:** not re-read; c23b's FAIL-as-evidenced stands.
   - **Hetzner:** still no Australian location (c23b [H1]).
   - **DigitalOcean:** excluded (production's provider).

## 1. Which Q items each option still cannot satisfy without a written provider answer

"Proc." means M's own runbook establishes it whatever the provider says. Nothing here is a qualification. Every Q is proved
only in M's qualification record, read by the second reader (QUALIFY-OFFHOST §4).

| Option | Q1 | Q2 | Q3 | Q4 | Q5 | Q6 | Q7 | Needs a written answer for a Q item |
|---|---|---|---|---|---|---|---|---|
| **Vultr `vc2-1c-1gb`, `mel`** (runbook A) | proc. | **COND**: published wording [V13] plus API label [V1] (generic, not plan-specific), plus `findmnt`/`lsblk` on M. **W1 needed for an unconditional Q2; without a written 'yes', Q2 needs the owner's written decision, not made here** | proc. (replace the shown password first, A §5) | proc. (firewall group IPv4/IPv6 + nftables) | proc. | noVNC [V5] | after the first 03:10 night; outbound 22 not documented as blocked (W4 asks) | **Q2 (W1, or the owner's written decision on [V13]; not made here).** W9 (static IPv4) supports `from=` and B7 |
| **Vultr Bare Metal `vbm-6c-32gb`, `mel`** (A §14) | **physical** | **physical disks**, `lsblk` shows drive models | proc. | proc. | proc. | noVNC [V15] | as above | **none**. W9 is still useful |
| **Linode `g6-nanode-1`, `au-mel`** (runbook B) | proc. (no personal access token) | **W1 required** ("local storage" [L4]; "a new disk is created on the destination host" [L10] is indirect) | proc. (root password typed at deploy) | proc. (Cloud Firewall + nftables) | proc. | web Lish [L5] | after the first night | **Q2 (W1)** |
| **BinaryLane Standard 1 GB, Melbourne** (B §12) | proc. | **W1 required, blocks the plan choice** (storage undocumented) | proc. (`01-afldb.conf` overrides `10-binarylane.conf`) | proc. (IPv4-only cloud firewall, so nftables carries IPv6) | proc. | Rescue Console [S12] | **blocked until the account review ends** (outbound 22 [S8]) | **Q2 (W1)**. The Q7 delay is documented, not a question |
| OVHcloud VPS, Sydney | proc. | **W1 required** (media only [O2]) | not assessed | not assessed | proc. | not assessed | not assessed | Q2, and the panel facts behind Q3/Q4/Q6 |
| AWS Lightsail, Sydney | proc. | FAIL as evidenced (c23b [A2]) | — | — | — | not established | — | not recommended |

## 2. Sources (read 24 Dec 2026 AEDT; c23b ids kept, new ids added)

- [V1] https://api.vultr.com/v2/plans?per_page=500. Read 2026-12-23T20:09:01Z. sha256 of the full response `41b25982…8de0` (it
  differs from c23b's `fb6c2238…`, but the `vc2-1c-1gb` fields are the same).
- [V3] https://docs.vultr.com/introduction-to-object-block-file-system-and-local-storage (unchanged: "directly attached to the
  instance"; updated 2025-05-02).
- [V5] Vultr Cloud Compute console (c23b).
- **[V13]** https://docs.vultr.com/support/products/storage/block-storage/what-is-the-latency-profile-of-vultr-block-storage-compared-to-local-instance-storage
  (markdown: the same URL with `.md`). `publish_date` 2026-11-27T23:17:50Z, `last_updated` 2026-12-11T01:06:22Z. The verbatim
  body is in the sources JSON.
- **[V14]** https://api.vultr.com/v2/plans-metal?per_page=500. Read 2026-12-23T20:09Z. `vbm-6c-32gb`: `disk` 960,
  `disk_count` 2, `type` SSD, `monthly_cost` 185, locations include `mel` and `syd`.
- **[V15]** https://docs.vultr.com/products/compute/instances/bare-metal/connection/vultr-console (updated 2026-11-04): "Vultr
  Console is a noVNC terminal that provides direct console access to instances."
- **[V16]** https://docs.vultr.com/vultr-vx1-cloud-compute (updated 2026-04-15). VX1 plans boot from block storage unless a
  `-###s` plan is chosen. **VX1 is not used:** its default boot disk is network block storage, which fails Q2.
- [L1] [L2] https://api.linode.com/v4/linode/types and /v4/regions. Read 2026-12-23T20:24Z. Both are byte-identical to c23b's
  read (`4d64f91d…`, `3b704d96…`). `g6-nanode-1`: 25,600 MB, US$5.00. `au-mel`: status ok, Cloud Firewall, Disk Encryption.
- [L3] [L4] [L5] Akamai TechDocs (c23b).
- **[L10]** https://techdocs.akamai.com/cloud-computing/docs/local-disk-encryption (markdown `.md`, `updatedAt` 2026-03-01):
  "By default, disk encryption is enabled on all Linodes." and the migration sentence quoted in §0.
- [S1] https://www.binarylane.com.au/vps-hosting (re-read: "NVME Storage", "Redundant storage", AUD 4.90 a month ex GST).
- [S8] [S12] BinaryLane support (c23b).
- **[S16]** https://support.binarylane.com.au/support/solutions/articles/11000130817-how-to-migrate-your-server-change-location-
  (modified 25 Nov 2026).
- **[O2]** https://www.ovhcloud.com/en-au/vps/ (the page loaded today; on 23 Dec it would not).
- **[O3]** https://ca.api.ovh.com/v1/order/catalog/public/baremetalServers?ovhSubsidiary=AU (public catalogue).
