#!/usr/bin/perl
# pc-blocks.pl (R6 r11, 29 Nov 2026): block extraction, input substitution and the static scan of the printed-command rehearsal
# (pc-run.sh). It never edits a Markdown procedure: it reads `git show <rev>:<path>` output on stdin and writes copies.
#   extract <doc-tag> <outdir> <prefix>   stdin = the Markdown; writes <outdir>/<prefix>NN-<name>.blk (the exact bytes between the
#                                         fences) and appends one line per block to <outdir>/index.tsv:
#                                         file  name  label  doc-tag  first-line-no  in-section-A(0/1)  contacts(0/1)  sha256
#   subst <in.blk> <out.blk> [NAME=VALUE | !NAME=VALUE]...
#                                         NAME=VALUE replaces the value of the input line `NAME=<...>` (the only documented edit);
#                                         !NAME=VALUE replaces a NON-input line `NAME=...` (a harness-made counterexample, reported as
#                                         such). Every other byte is copied. Exit 3 if an input line stays unfilled or a named line is
#                                         missing. Prints one `EDIT ...` line per changed line.
#   scan <index.tsv> <superseded.txt>     the static checks of case 6, one `HIT ...` or `INFO ...` line per finding, then a summary.
use strict; use warnings;
use Digest::SHA qw(sha256_hex);
binmode STDIN; binmode STDOUT;
my $cmd = shift // die "usage\n";

if ($cmd eq 'extract') {
  my ($tag, $out, $prefix) = @ARGV; local $/; my $doc = <STDIN>;
  my @l = split /\n/, $doc, -1; my ($inA, $n, $i) = (0, 0, 0);
  open my $ix, '>>', "$out/index.tsv" or die;
  while ($i < @l) {
    my $s = $l[$i];
    if ($s =~ /^## /) { $inA = ($s =~ /^## A\. /) ? 1 : 0; }
    if ($s eq '```bash' && $i + 1 < @l && $l[$i + 1] =~ /^# BLOCK (\S+) \[(WS|ADM-ROOT)\]/) {
      my ($name, $label) = ($1, $2); my $first = $i + 2; my $j = $i + 1; my @b;
      while ($j < @l && $l[$j] ne '```') { push @b, $l[$j]; $j++; }
      die "unterminated block $name\n" if $j >= @l;
      my $text = join("\n", @b) . "\n"; $n++;
      my $f = sprintf('%s%02d-%s.blk', $prefix, $n, $name);
      open my $o, '>', "$out/$f" or die; binmode $o; print $o $text; close $o;
      my $contacts = ($b[0] =~ /contacts /) ? 1 : 0;
      print $ix join("\t", $f, $name, $label, $tag, $first - 1, $inA, $contacts, sha256_hex($text)), "\n";
      $i = $j;
    }
    $i++;
  }
  close $ix; print "extracted $n blocks from $tag\n"; exit 0;
}

if ($cmd eq 'subst') {
  my ($in, $out, @kv) = @ARGV; open my $f, '<', $in or die; binmode $f; local $/; my $t = <$f>; close $f;
  my @l = split /\n/, $t, -1; my %want; my %ce;
  for (@kv) { if (/^!([A-Z_][A-Z0-9_]*)=(.*)$/s) { $ce{$1} = $2 } elsif (/^([A-Z_][A-Z0-9_]*)=(.*)$/s) { $want{$1} = $2 } else { die "bad $_\n" } }
  my %done; my $bad = 0;
  for my $k (0 .. $#l) {
    if ($l[$k] =~ /^([A-Z_][A-Z0-9_]*)=<(.*)>$/) {
      my $nm = $1;
      if (exists $want{$nm}) { $l[$k] = "$nm=$want{$nm}"; $done{$nm}++; print "EDIT input line ", $k + 1, ": $nm (documented input)\n"; }
      else { print "UNFILLED input line ", $k + 1, ": $nm\n"; $bad = 1; }
    } elsif ($l[$k] =~ /^([A-Z_][A-Z0-9_]*)=(.*)$/ && exists $ce{$1}) {
      my $nm = $1; $l[$k] = "$nm=$ce{$nm}"; $done{"!$nm"}++;
      print "EDIT non-input line ", $k + 1, ": $nm (HARNESS-MADE COUNTEREXAMPLE: not a documented input)\n";
    }
  }
  for (keys %want) { unless ($done{$_}) { print "MISSING input line $_\n"; $bad = 1; } }
  for (keys %ce) { unless (($done{"!$_"} // 0) == 1) { print "MISSING or repeated line $_ (counterexample)\n"; $bad = 1; } }
  open my $o, '>', $out or die; binmode $o; print $o join("\n", @l); close $o;
  exit($bad ? 3 : 0);
}

if ($cmd eq 'scan') {
  my ($index, $supf) = @ARGV; my @sup;
  open my $sf, '<', $supf or die; while (<$sf>) { chomp; s/\r//; next unless /^([0-9a-f]{8,64})\s+(.*)$/; push @sup, [$1, $2]; } close $sf;
  my $dir = $index; $dir =~ s{/[^/]*$}{};
  open my $ix, '<', $index or die; my @blocks = map { chomp; [split /\t/] } <$ix>; close $ix;
  my %env = map { $_ => 1 } qw(HOME PATH PWD OLDPWD USER LOGNAME SHELL TERM LANG LC_ALL TMPDIR HOSTNAME UID EUID BASH BASHPID
    BASH_REMATCH RANDOM SECONDS LINENO IFS PPID);
  my (%assigned, %funcs); my ($hits, $infos) = (0, 0);
  $funcs{'WS'}{'ADM'} = 'Phase 1 (outside section A: a fenced definition with the inline placeholder HostKeyAlias=<name>)';
  for my $blk (@blocks) {
    my ($file, $name, $label, $doc, $line0, $inA, $contacts, $sha) = @$blk;
    open my $f, '<', "$dir/$file" or die; binmode $f; local $/; my $t = <$f>; close $f;
    my @lines = split /\n/, $t, -1;
    # (a) superseded values: the full value and its first 8 hex characters, anywhere in the block
    for my $k (0 .. $#lines) {
      for my $s (@sup) {
        my ($v, $what) = @$s; my $p8 = substr($v, 0, 8);
        if ($lines[$k] =~ /\Q$v\E/i) { print "HIT superseded-full $doc:", $line0 + $k + 1, " block=$name value=$v ($what)\n"; $hits++; }
        elsif ($lines[$k] =~ /\Q$p8\E/i) { print "HIT superseded-prefix $doc:", $line0 + $k + 1, " block=$name prefix=$p8 ($what)\n"; $hits++; }
      }
      if ($lines[$k] =~ /(@@[A-Z_]+@@)/) { print "HIT placeholder $doc:", $line0 + $k + 1, " block=$name $1 (unfilled template value)\n"; $hits++; }
      if ($lines[$k] !~ /^[A-Z_][A-Z0-9_]*=<.*>$/ && $lines[$k] =~ /(<[A-Za-z][^<>]*>)/) {
        print "HIT inline-placeholder $doc:", $line0 + $k + 1, " block=$name $1 (not on an input line NAME=<...>)\n"; $hits++; }
    }
    # (b) variables used but never assigned in an earlier block or this block (same session), and functions likewise
    my ($uses, $asg, $fdef, $cmds, $safe) = shell_scan(\@lines);
    $assigned{$label}{$_} = $name for keys %$asg;
    $funcs{$label}{$_} = $name for keys %$fdef;
    for my $u (sort { $uses->{$a} <=> $uses->{$b} } keys %$uses) {
      next if exists $assigned{$label}{$u};
      if ($env{$u}) { print "INFO env-variable $doc:", $line0 + $uses->{$u}, " block=$name \$$u (from the session environment)\n"; $infos++; next; }
      print "HIT unassigned-variable $doc:", $line0 + $uses->{$u}, " block=$name session=$label \$$u is used but not assigned in an earlier $label block or in this block\n"; $hits++;
    }
    for my $u (sort keys %$safe) { next if exists $assigned{$label}{$u} || $env{$u};
      print "INFO defaulted-variable $doc:", $line0 + $safe->{$u}, " block=$name \${$u…} has a default operator (safe under set -u) and is not assigned earlier\n"; $infos++; }
    for my $c (sort keys %$cmds) {
      my @all = map { keys %{ $funcs{$_} } } keys %funcs; my %known = map { $_ => 1 } @all;
      next unless $known{$c} || $c eq 'enrol' || $c eq 'chk';
      if (!exists $funcs{$label}{$c}) { print "HIT undefined-function $doc:", $line0 + $cmds->{$c}, " block=$name session=$label $c is called but not defined in an earlier $label block\n"; $hits++; }
      elsif ($funcs{$label}{$c} =~ /^Phase 1/) { print "INFO function $doc:", $line0 + $cmds->{$c}, " block=$name $c comes from $funcs{$label}{$c}\n"; $infos++; }
    }
  }
  print "STATIC SCAN SUMMARY blocks=", scalar(@blocks), " hits=$hits infos=$infos\n"; exit 0;
}
die "unknown command $cmd\n";

# A small quote-aware shell scanner: returns (uses{name=>line}, assigns{name=>line}, funcdefs{name=>line}, commands{name=>line},
# defaulted-uses{name=>line}). Contexts: N (normal), C (command substitution, with paren depth), D (double quotes).
sub shell_scan {
  my ($lr) = @_; my @lines = @$lr; my (%use, %asg, %fdef, %cmd, %safe);
  for my $k (0 .. $#lines) {   # input lines NAME=<...> assign NAME; blank them so their prose is not parsed as shell
    if ($lines[$k] =~ /^([A-Z_][A-Z0-9_]*)=<.*>$/) { $asg{$1} //= $k + 1; $lines[$k] = ''; }
  }
  my $t = join("\n", @lines) . "\n"; my $n = length $t; my $i = 0; my $ln = 1;
  my @st = (['N', 0]); my $cmdpos = 1; my $declmode = 0; my $incase = 0;   # incase: inside case ... esac, where `)` ends a pattern and a command follows
  my $at_word_start = 1;
  while ($i < $n) {
    my $c = substr($t, $i, 1); my $ctx = $st[-1][0];
    if ($c eq "\n") { $ln++; if ($ctx ne 'D') { $cmdpos = 1; $declmode = 0; } $at_word_start = 1; $i++; next; }
    if ($ctx eq 'D') {
      if ($c eq '\\') { $ln++ if substr($t, $i + 1, 1) eq "\n"; $i += 2; next; }
      if ($c eq '"') { pop @st; $i++; $at_word_start = 0; next; }
      if ($c eq '$') { $i = dollar($t, $i, $ln, \%use, \%safe, \@st, \$cmdpos); next; }
      $i++; next;
    }
    # N or C
    if ($c eq '\\') { if (substr($t, $i + 1, 1) eq "\n") { $ln++; } $i += 2; $at_word_start = 0; next; }
    if ($c eq "'") { my $j = index($t, "'", $i + 1); $j = $n - 1 if $j < 0; $ln += () = substr($t, $i, $j - $i + 1) =~ /\n/g; $i = $j + 1; $at_word_start = 0; $cmdpos = 0 unless $declmode; next; }
    if ($c eq '"') { push @st, ['D', 0]; $i++; $at_word_start = 0; next; }
    if ($c eq '#' && $at_word_start) { my $j = index($t, "\n", $i); $i = $j < 0 ? $n : $j; next; }
    if ($c eq ' ' || $c eq "\t") { $at_word_start = 1; $i++; next; }
    if ($c eq ';' || $c eq '&' || $c eq '|') { $cmdpos = 1; $declmode = 0; $at_word_start = 1; $i++; next; }
    if ($c eq '(') { if ($ctx eq 'C') { $st[-1][1]++; } $cmdpos = 1; $at_word_start = 1; $i++; next; }
    if ($c eq ')') { if ($ctx eq 'C') { if ($st[-1][1] == 0) { pop @st; } else { $st[-1][1]--; } } $cmdpos = ($ctx eq 'N' && $incase) ? 1 : 0; $at_word_start = 0; $i++; next; }
    if ($c eq '<' || $c eq '>') { $i++; $i++ while $i < $n && substr($t, $i, 1) =~ /[<>&]/; $at_word_start = 1; next; }
    if ($c eq '$') { $i = dollar($t, $i, $ln, \%use, \%safe, \@st, \$cmdpos); $at_word_start = 0; $cmdpos = 0 unless $declmode; next; }
    # a word
    if ($at_word_start) {
      my $rest = substr($t, $i, 200);
      if ($rest =~ /^\d*[<>]/) { $i += length($&); $i++ while $i < $n && substr($t, $i, 1) =~ /[<>&]/; $at_word_start = 1; next; }
      if ($cmdpos || $declmode) {
        if ($rest =~ /^([A-Za-z_][A-Za-z0-9_]*)\+?=/) { $asg{$1} //= $ln; $i += length($&); $at_word_start = 0; next; }
        if ($declmode && $rest =~ /^([A-Za-z_][A-Za-z0-9_]*)(?=[\s;&|)]|$)/) { $asg{$1} //= $ln; $i += length($1); next; }
      }
      if ($cmdpos) {
        if ($rest =~ /^([A-Za-z_][A-Za-z0-9_-]*)\s*\(\)/) { $fdef{$1} //= $ln; $i += length($&); $cmdpos = 1; next; }
        if ($rest =~ /^(export|local|declare|readonly|typeset)(?=\s)/) { $declmode = 1; $cmdpos = 0; $i += length($1); next; }
        if ($rest =~ /^case\s/) { $incase++; $cmdpos = 0; $i += 4; next; }
        if ($rest =~ /^esac(?=[\s;)]|$)/) { $incase-- if $incase; $i += 4; next; }
        if ($rest =~ /^(then|do|else|elif|if|while|until|!|\{|\}|time)(?=[\s;]|$)/) { $i += length($1); next; }
        if ($rest =~ /^for\s+([A-Za-z_][A-Za-z0-9_]*)\s+in\b/) { $asg{$1} //= $ln; $i += length($&); $cmdpos = 0; next; }
        if ($rest =~ /^([A-Za-z_][A-Za-z0-9_.:\/-]*)/) { $cmd{$1} //= $ln; $i += length($1); $cmdpos = 0; $at_word_start = 0; next; }
        $cmdpos = 0;   # a command word such as `[`, `:` or `/usr/bin/bash`
      }
    }
    $at_word_start = 0; $i++;
  }
  return (\%use, \%asg, \%fdef, \%cmd, \%safe);
}

sub dollar {
  my ($t, $i, $ln, $use, $safe, $st, $cmdposref) = @_;
  my $rest = substr($t, $i, 300);
  if ($rest =~ /^\$\(\(/) { push @$st, ['C', 1]; return $i + 3; }
  if ($rest =~ /^\$\(/) { push @$st, ['C', 0]; $$cmdposref = 1; return $i + 2; }
  if ($rest =~ /^\$\{[#!]?([A-Za-z_][A-Za-z0-9_]*)(:?[-=+?])?/) {
    my ($nm, $op) = ($1, $2);
    if (defined $op && $op =~ /[-=+]/) { $safe->{$nm} //= $ln; } else { $use->{$nm} //= $ln; }
    my $d = 0; my $j = $i + 1; while ($j < length $t) { my $c = substr($t, $j, 1); $d++ if $c eq '{'; if ($c eq '}') { $d--; last if $d == 0; } $j++; }
    return $j + 1;
  }
  if ($rest =~ /^\$\{?([0-9@*#?\$!-])/) { return $i + length($&); }
  if ($rest =~ /^\$([A-Za-z_][A-Za-z0-9_]*)/) { $use->{$1} //= $ln; return $i + length($&); }
  return $i + 1;
}
