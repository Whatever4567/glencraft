(module
  (memory (export "memory") 128)
  (global $hp (mut i32) (i32.const 0))
  (func (export "heap_set") (param i32) (global.set $hp (local.get 0)))
  (func $alloc (param $n i32) (result i32)
    (local $p i32) (local $need i32)
    (local.set $p (global.get $hp))
    (global.set $hp (i32.add (local.get $p) (i32.and (i32.add (local.get $n) (i32.const 15)) (i32.const -16))))
    (local.set $need (i32.sub (i32.div_u (i32.add (global.get $hp) (i32.const 65535)) (i32.const 65536)) (memory.size)))
    (if (i32.gt_s (local.get $need) (i32.const 0)) (then (drop (memory.grow (local.get $need)))))
    (local.get $p))

  (global $cx (mut i32) (i32.const 0)) (global $cz (mut i32) (i32.const 0))
  (global $W (mut i32) (i32.const 0)) (global $H (mut i32) (i32.const 0)) (global $D (mut i32) (i32.const 0)) (global $CH (mut i32) (i32.const 0))
  (global $VOX (mut i32) (i32.const 0)) (global $BX0 (mut i32) (i32.const 0)) (global $BZ0 (mut i32) (i32.const 0)) (global $BW (mut i32) (i32.const 0)) (global $BD (mut i32) (i32.const 0))
  (global $ST (mut i32) (i32.const 0)) (global $PL (mut i32) (i32.const 0)) (global $EN (mut i32) (i32.const 0)) (global $LF (mut i32) (i32.const 0)) (global $LG (mut i32) (i32.const 0))
  (global $flags (mut i32) (i32.const 0)) (global $LAY (mut i32) (i32.const 0))
  (global $YB (mut i32) (i32.const 0)) (global $XN (mut i32) (i32.const 0))
  (global $CS (mut i32) (i32.const 0)) (global $CB (mut i32) (i32.const 0)) (global $cX0 (mut i32) (i32.const 0)) (global $cZ0 (mut i32) (i32.const 0)) (global $cRS (mut i32) (i32.const 0))
  (global $FUR (mut i32) (i32.const 0)) (global $BED (mut i32) (i32.const 0)) (global $WAT (mut i32) (i32.const 0)) (global $LAV (mut i32) (i32.const 0))
  (global $FQ (mut i32) (i32.const 0))
  (global $rec (mut i32) (i32.const 0)) (global $nrec (mut i32) (i32.const 0))
  (global $lrec (mut i32) (i32.const 0)) (global $nlrec (mut i32) (i32.const 0))
  (global $cavN (mut i32) (i32.const 0))
  (global $resbase (mut i32) (i32.const 0))

  (func $tb (param $base i32) (param $b i32) (result i32)
    (if (result i32) (i32.ge_u (local.get $b) (i32.const 1024)) (then (i32.const 0))
      (else (i32.load8_u (i32.add (local.get $base) (local.get $b))))))
  (func $vox (param $x i32) (param $y i32) (param $z i32) (result i32)
    (i32.load16_u (i32.add (global.get $VOX) (i32.mul (i32.const 2)
      (i32.add (i32.mul (i32.add (i32.mul (i32.sub (local.get $x) (global.get $BX0)) (global.get $H)) (local.get $y)) (global.get $BD))
               (i32.sub (local.get $z) (global.get $BZ0)))))))
  ;; face record: 8 bytes [type u16][dir u8][0][x u8? no] use u16 each: type, dir, x, z and y? 5 values. use 12 bytes: type u16, dir u16, x u16, y u16, z u16, pad
  (func $pushF (param $b i32) (param $d i32) (param $x i32) (param $y i32) (param $z i32)
    (local $o i32)
    (local.set $o (i32.add (global.get $rec) (i32.mul (global.get $nrec) (i32.const 12))))
    (i32.store16 (local.get $o) (local.get $b))
    (i32.store16 offset=2 (local.get $o) (local.get $d))
    (i32.store16 offset=4 (local.get $o) (local.get $x))
    (i32.store16 offset=6 (local.get $o) (local.get $y))
    (i32.store16 offset=8 (local.get $o) (local.get $z))
    (global.set $nrec (i32.add (global.get $nrec) (i32.const 1))))
  (func $pushL (param $b i32) (param $x i32) (param $y i32) (param $z i32)
    (local $o i32)
    (local.set $o (i32.add (global.get $lrec) (i32.mul (global.get $nlrec) (i32.const 8))))
    (i32.store16 (local.get $o) (local.get $b))
    (i32.store16 offset=2 (local.get $o) (local.get $x))
    (i32.store16 offset=4 (local.get $o) (local.get $y))
    (i32.store16 offset=6 (local.get $o) (local.get $z))
    (global.set $nlrec (i32.add (global.get $nlrec) (i32.const 1))))
  (func $corner (param $d i32) (param $v i32) (param $k i32) (result i32)
    (i32.load8_u (i32.add (global.get $FQ) (i32.add (i32.add (i32.mul (local.get $d) (i32.const 12)) (i32.mul (local.get $v) (i32.const 3))) (local.get $k)))))

  (func (export "mesh") (param $p i32) (result i32)
    (local $x i32) (local $y i32) (local $z i32) (local $b i32) (local $n i32) (local $d i32) (local $s i32)
    (local $x0 i32) (local $z0 i32) (local $x1 i32) (local $z1 i32)
    (local $tx0 i32) (local $tz0 i32) (local $tx1 i32) (local $tz1 i32) (local $td i32) (local $tw i32)
    (local $tops i32) (local $yy i32) (local $bb i32) (local $top i32)
    (local $skip i32) (local $exposed i32) (local $ni i32) (local $nx i32) (local $nz i32)
    (local $any i32) (local $draw i32) (local $fx i32) (local $fy i32) (local $fz i32) (local $ci i32)
    (local $surf i32) (local $fast i32) (local $ta i32)
    (local $cnt i32) (local $t i32) (local $i i32) (local $k i32)
    (local $nf i32) (local $isM i32) (local $ly i32)
    (local $cnts i32) (local $order i32) (local $no i32)
    (local $pos i32) (local $nor i32) (local $uv i32) (local $lay i32) (local $ind i32)
    (local $f i32) (local $v i32) (local $o i32) (local $dd i32)
    (local $rx i32) (local $ry i32) (local $rz i32) (local $rt i32)
    (local $u16 i32) (local $heap0 i32) (local $mergedNf i32) (local $sec i32)
    (local $ntypes i32) (local $tl i32) (local $dc i32) (local $gstart i32) (local $q i32)
    (local $maxb i32) (local $present i32) (local $mflag i32) (local $cntL i32) (local $ltypes i32) (local $nl i32)
    (local $out i32) (local $r i32) (local $nn i32) (local $b4 i32) (local $o6 i32) (local $cntStart i32)

    (global.set $cx (i32.load (local.get $p)))
    (global.set $cz (i32.load offset=4 (local.get $p)))
    (global.set $W (i32.load offset=8 (local.get $p)))
    (global.set $H (i32.load offset=12 (local.get $p)))
    (global.set $D (i32.load offset=16 (local.get $p)))
    (global.set $CH (i32.load offset=20 (local.get $p)))
    (global.set $VOX (i32.load offset=24 (local.get $p)))
    (global.set $BX0 (i32.load offset=28 (local.get $p)))
    (global.set $BZ0 (i32.load offset=32 (local.get $p)))
    (global.set $BW (i32.load offset=36 (local.get $p)))
    (global.set $BD (i32.load offset=40 (local.get $p)))
    (global.set $ST (i32.load offset=44 (local.get $p)))
    (global.set $PL (i32.load offset=48 (local.get $p)))
    (global.set $EN (i32.load offset=52 (local.get $p)))
    (global.set $LF (i32.load offset=56 (local.get $p)))
    (global.set $LG (i32.load offset=60 (local.get $p)))
    (global.set $flags (i32.load offset=64 (local.get $p)))
    (global.set $LAY (i32.load offset=68 (local.get $p)))
    (global.set $YB (i32.load offset=72 (local.get $p)))
    (global.set $XN (i32.load offset=76 (local.get $p)))
    (global.set $CS (i32.load offset=80 (local.get $p)))
    (global.set $CB (i32.load offset=84 (local.get $p)))
    (global.set $cX0 (i32.load offset=88 (local.get $p)))
    (global.set $cZ0 (i32.load offset=92 (local.get $p)))
    (global.set $cRS (i32.load offset=96 (local.get $p)))
    (global.set $FUR (i32.load offset=108 (local.get $p)))
    (global.set $BED (i32.load offset=112 (local.get $p)))
    (global.set $WAT (i32.load offset=116 (local.get $p)))
    (global.set $LAV (i32.load offset=120 (local.get $p)))
    (global.set $FQ (i32.load offset=124 (local.get $p)))
    (local.set $surf (i32.and (global.get $flags) (i32.const 1)))
    (local.set $fast (i32.ne (i32.and (global.get $flags) (i32.const 2)) (i32.const 0)))
    (local.set $ta (i32.ne (i32.and (global.get $flags) (i32.const 32)) (i32.const 0)))
    (global.set $cavN (i32.const 0))
    (local.set $heap0 (global.get $hp))

    (local.set $x0 (i32.mul (global.get $cx) (global.get $CH)))
    (local.set $z0 (i32.mul (global.get $cz) (global.get $CH)))
    (local.set $x1 (select (global.get $W) (i32.add (local.get $x0) (global.get $CH)) (i32.lt_s (global.get $W) (i32.add (local.get $x0) (global.get $CH)))))
    (local.set $z1 (select (global.get $D) (i32.add (local.get $z0) (global.get $CH)) (i32.lt_s (global.get $D) (i32.add (local.get $z0) (global.get $CH)))))

    (if (local.get $surf)
      (then
        (local.set $tx0 (select (i32.const 0) (i32.sub (local.get $x0) (i32.const 1)) (i32.lt_s (i32.sub (local.get $x0) (i32.const 1)) (i32.const 0))))
        (local.set $tz0 (select (i32.const 0) (i32.sub (local.get $z0) (i32.const 1)) (i32.lt_s (i32.sub (local.get $z0) (i32.const 1)) (i32.const 0))))
        (local.set $tx1 (i32.sub (global.get $W) (i32.const 1)))
        (if (i32.gt_s (local.get $tx0) (local.get $x1)) (then (local.set $tx1 (local.get $tx0)))
          (else (if (i32.lt_s (local.get $x1) (local.get $tx1)) (then (local.set $tx1 (local.get $x1))))))
        (local.set $tz1 (i32.sub (global.get $D) (i32.const 1)))
        (if (i32.gt_s (local.get $tz0) (local.get $z1)) (then (local.set $tz1 (local.get $tz0)))
          (else (if (i32.lt_s (local.get $z1) (local.get $tz1)) (then (local.set $tz1 (local.get $z1))))))
        (local.set $td (i32.add (i32.sub (local.get $tz1) (local.get $tz0)) (i32.const 1)))
        (local.set $tw (i32.add (i32.sub (local.get $tx1) (local.get $tx0)) (i32.const 1)))
        (local.set $tops (call $alloc (i32.mul (i32.mul (local.get $tw) (local.get $td)) (i32.const 4))))
        (local.set $x (local.get $tx0))
        (block $bx (loop $lx
          (br_if $bx (i32.gt_s (local.get $x) (local.get $tx1)))
          (local.set $z (local.get $tz0))
          (block $bz (loop $lz
            (br_if $bz (i32.gt_s (local.get $z) (local.get $tz1)))
            (local.set $top (i32.const 0))
            (local.set $yy (i32.sub (global.get $H) (i32.const 2)))
            (block $by (loop $ly
              (br_if $by (i32.le_s (local.get $yy) (i32.const 0)))
              (local.set $bb (call $vox (local.get $x) (local.get $yy) (local.get $z)))
              (if (i32.and (i32.ne (local.get $bb) (i32.const 0))
                    (i32.and (i32.ne (local.get $bb) (global.get $WAT))
                    (i32.and (i32.ne (local.get $bb) (global.get $LAV))
                    (i32.and (i32.eqz (call $tb (global.get $LF) (local.get $bb)))
                    (i32.and (i32.eqz (call $tb (global.get $LG) (local.get $bb)))
                             (i32.eqz (call $tb (global.get $PL) (local.get $bb))))))))
                (then (local.set $top (local.get $yy)) (br $by)))
              (local.set $yy (i32.sub (local.get $yy) (i32.const 1)))
              (br $ly)))
            (i32.store (i32.add (local.get $tops) (i32.mul (i32.const 4) (i32.add (i32.mul (i32.sub (local.get $x) (local.get $tx0)) (local.get $td)) (i32.sub (local.get $z) (local.get $tz0))))) (local.get $top))
            (local.set $z (i32.add (local.get $z) (i32.const 1)))
            (br $lz)))
          (local.set $x (i32.add (local.get $x) (i32.const 1)))
          (br $lx)))))

    (local.set $maxb (i32.mul (i32.mul (i32.add (global.get $CH) (i32.const 2)) (i32.add (global.get $CH) (i32.const 2))) (i32.add (global.get $H) (i32.const 1))))
    (global.set $rec (call $alloc (i32.mul (i32.mul (local.get $maxb) (i32.const 6)) (i32.const 12))))
    (global.set $lrec (call $alloc (i32.mul (local.get $maxb) (i32.const 8))))
    (global.set $nrec (i32.const 0))
    (global.set $nlrec (i32.const 0))

    (local.set $x (local.get $x0))
    (block $ex (loop $lx2
      (br_if $ex (i32.ge_s (local.get $x) (local.get $x1)))
      (local.set $y (i32.const 0))
      (block $ey (loop $ly2
        (br_if $ey (i32.ge_s (local.get $y) (global.get $H)))
        (local.set $z (local.get $z0))
        (block $ez (loop $lz2
          (br_if $ez (i32.ge_s (local.get $z) (local.get $z1)))
          (block $next
            (local.set $b (call $vox (local.get $x) (local.get $y) (local.get $z)))
            (br_if $next (i32.eqz (local.get $b)))
            (if (local.get $surf)
              (then
                (local.set $skip (i32.lt_s (local.get $y)
                  (i32.sub (i32.load (i32.add (local.get $tops) (i32.mul (i32.const 4) (i32.add (i32.mul (i32.sub (local.get $x) (local.get $tx0)) (local.get $td)) (i32.sub (local.get $z) (local.get $tz0)))))) (i32.const 6))))
                (if (local.get $skip)
                  (then
                    (local.set $exposed (i32.const 0))
                    (local.set $ni (i32.const 0))
                    (block $en (loop $ln
                      (br_if $en (i32.ge_s (local.get $ni) (i32.const 4)))
                      (local.set $nx (i32.add (local.get $x) (select (i32.const 1) (select (i32.const -1) (i32.const 0) (i32.eq (local.get $ni) (i32.const 1))) (i32.eq (local.get $ni) (i32.const 0)))))
                      (local.set $nz (i32.add (local.get $z) (select (i32.const 1) (select (i32.const -1) (i32.const 0) (i32.eq (local.get $ni) (i32.const 2))) (i32.eq (local.get $ni) (i32.const 3)))))
                      (if (i32.or (i32.or (i32.lt_s (local.get $nx) (i32.const 0)) (i32.lt_s (local.get $nz) (i32.const 0)))
                                  (i32.or (i32.ge_s (local.get $nx) (global.get $W)) (i32.ge_s (local.get $nz) (global.get $D))))
                        (then (local.set $exposed (i32.const 1)) (br $en)))
                      (if (i32.gt_s (local.get $y) (i32.load (i32.add (local.get $tops) (i32.mul (i32.const 4) (i32.add (i32.mul (i32.sub (local.get $nx) (local.get $tx0)) (local.get $td)) (i32.sub (local.get $nz) (local.get $tz0)))))))
                        (then (local.set $exposed (i32.const 1)) (br $en)))
                      (local.set $ni (i32.add (local.get $ni) (i32.const 1)))
                      (br $ln)))
                    (br_if $next (i32.eqz (local.get $exposed)))))))
            (if (i32.or (i32.eq (local.get $b) (global.get $WAT))
                  (i32.or (i32.ne (call $tb (global.get $EN) (local.get $b)) (i32.const 0))
                  (i32.or (i32.eq (call $tb (global.get $PL) (local.get $b)) (i32.const 1))
                  (i32.or (i32.eq (local.get $b) (global.get $FUR)) (i32.eq (local.get $b) (global.get $BED))))))
              (then
                (call $pushL (local.get $b) (local.get $x) (local.get $y) (local.get $z))
                (br $next)))
            (local.set $any (i32.const 0))
            (local.set $d (i32.const 0))
            (block $ed (loop $ld
              (br_if $ed (i32.ge_s (local.get $d) (i32.const 6)))
              (block $nd
                (local.set $draw (i32.const 1))
                (local.set $n (i32.const 0))
    local.get $d
    i32.const 0
    i32.eq
    if
      local.get $x
      i32.const 1
      i32.add
      global.get $W
      i32.ge_s
      if
        i32.const 0
        local.set $draw
      else
        local.get $x
        i32.const 1
        i32.add
        local.get $y
        local.get $z
        call $vox
        local.set $n
      end
    end
    local.get $d
    i32.const 1
    i32.eq
    if
      local.get $x
      i32.eqz
      if
        i32.const 0
        local.set $draw
      else
        local.get $x
        i32.const 1
        i32.sub
        local.get $y
        local.get $z
        call $vox
        local.set $n
      end
    end
    local.get $d
    i32.const 2
    i32.eq
    if
      local.get $y
      i32.const 1
      i32.add
      global.get $H
      i32.ge_s
      if
        i32.const 0
        local.set $n
      else
        local.get $x
        local.get $y
        i32.const 1
        i32.add
        local.get $z
        call $vox
        local.set $n
      end
    end
    local.get $d
    i32.const 3
    i32.eq
    if
      local.get $y
      i32.eqz
      if
        global.get $flags
        i32.const 4
        i32.and
        i32.eqz
        if
          i32.const 0
          local.set $draw
        else
          global.get $YB
          local.get $x
          global.get $BX0
          i32.sub
          global.get $BD
          i32.mul
          local.get $z
          global.get $BZ0
          i32.sub
          i32.add
          i32.const 2
          i32.mul
          i32.add
          i32.load16_u
          local.set $n
        end
      else
        local.get $x
        local.get $y
        i32.const 1
        i32.sub
        local.get $z
        call $vox
        local.set $n
      end
    end
    local.get $d
    i32.const 4
    i32.eq
    if
      local.get $z
      i32.const 1
      i32.add
      global.get $D
      i32.ge_s
      if
        i32.const 0
        local.set $draw
      else
        local.get $x
        local.get $y
        local.get $z
        i32.const 1
        i32.add
        call $vox
        local.set $n
      end
    end
    local.get $d
    i32.const 5
    i32.eq
    if
      local.get $z
      i32.eqz
      if
        global.get $flags
        i32.const 8
        i32.and
        i32.eqz
        if
          i32.const 0
          local.set $draw
        else
          global.get $XN
          local.get $x
          global.get $H
          i32.mul
          local.get $y
          i32.add
          i32.const 2
          i32.mul
          i32.add
          i32.load16_u
          local.set $n
        end
      else
        local.get $x
        local.get $y
        local.get $z
        i32.const 1
        i32.sub
        call $vox
        local.set $n
      end
    end
(br_if $nd (i32.eqz (local.get $draw)))
                (local.set $s (call $tb (global.get $ST) (local.get $n)))
                (if (i32.and (i32.eq (local.get $s) (i32.const 3))
                      (i32.and (local.get $fast)
                        (i32.or (i32.eq (local.get $n) (i32.const 9)) (i32.or (i32.eq (local.get $n) (i32.const 134)) (i32.ne (call $tb (global.get $LF) (local.get $n)) (i32.const 0))))))
                  (then (local.set $s (i32.const 0))))
                (br_if $nd (i32.or (i32.eqz (local.get $s)) (i32.and (i32.gt_u (local.get $s) (i32.const 1)) (i32.eq (local.get $n) (local.get $b)))))
                (if (i32.and (i32.ne (global.get $CS) (i32.const 0)) (i32.gt_s (local.get $y) (i32.const 0)))
                  (then
                    (local.set $fx (select (i32.add (local.get $x) (i32.const 1)) (select (i32.sub (local.get $x) (i32.const 1)) (local.get $x) (i32.eq (local.get $d) (i32.const 1))) (i32.eq (local.get $d) (i32.const 0))))
                    (local.set $fy (select (i32.add (local.get $y) (i32.const 1)) (select (i32.sub (local.get $y) (i32.const 1)) (local.get $y) (i32.eq (local.get $d) (i32.const 3))) (i32.eq (local.get $d) (i32.const 2))))
                    (local.set $fz (select (i32.add (local.get $z) (i32.const 1)) (select (i32.sub (local.get $z) (i32.const 1)) (local.get $z) (i32.eq (local.get $d) (i32.const 5))) (i32.eq (local.get $d) (i32.const 4))))
                    (if (i32.lt_s (local.get $fy) (global.get $H))
                      (then
                        (local.set $ci (i32.add (i32.mul (i32.add (i32.mul (i32.sub (local.get $fx) (global.get $cX0)) (global.get $cRS)) (i32.sub (local.get $fz) (global.get $cZ0))) (global.get $H)) (local.get $fy)))
                        (if (i32.and (i32.eqz (i32.load8_u (i32.add (global.get $CS) (local.get $ci)))) (i32.eqz (i32.load8_u (i32.add (global.get $CB) (local.get $ci)))))
                          (then (global.set $cavN (i32.add (global.get $cavN) (i32.const 1))) (br $nd)))))))
                (call $pushF (local.get $b) (local.get $d) (local.get $x) (local.get $y) (local.get $z))
                (local.set $any (i32.const 1))
              )
              (local.set $d (i32.add (local.get $d) (i32.const 1)))
              (br $ld)))
            (if (local.get $any) (then (call $pushL (local.get $b) (local.get $x) (local.get $y) (local.get $z))))
          )
          (local.set $z (i32.add (local.get $z) (i32.const 1)))
          (br $lz2)))
        (local.set $y (i32.add (local.get $y) (i32.const 1)))
        (br $ly2)))
      (local.set $x (i32.add (local.get $x) (i32.const 1)))
      (br $lx2)))

    ;; classify types: present count per type, merged flag
    ;; cnts: 1024 * 6 counts of faces per dir, plus merged decision
    (local.set $cnts (call $alloc (i32.mul (i32.const 1024) (i32.mul (i32.const 6) (i32.const 4)))))
    (memory.fill (local.get $cnts) (i32.const 0) (i32.mul (i32.const 1024) (i32.const 24)))
    (local.set $i (i32.const 0))
    (block $er (loop $lr
      (br_if $er (i32.ge_u (local.get $i) (global.get $nrec)))
      (local.set $o (i32.add (global.get $rec) (i32.mul (local.get $i) (i32.const 12))))
      (local.set $rt (i32.load16_u (local.get $o)))
      (local.set $dd (i32.load16_u offset=2 (local.get $o)))
      (if (i32.lt_u (local.get $rt) (i32.const 1024))
        (then
          (local.set $k (i32.add (local.get $cnts) (i32.mul (i32.const 4) (i32.add (i32.mul (local.get $rt) (i32.const 6)) (local.get $dd)))))
          (i32.store (local.get $k) (i32.add (i32.load (local.get $k)) (i32.const 1)))))
      (local.set $i (i32.add (local.get $i) (i32.const 1)))
      (br $lr)))

    ;; output starts at heap
    (local.set $out (call $alloc (i32.const 64)))
    (global.set $resbase (local.get $out))
    ;; header: mergedNf, leftoverTypes, listTypes, cavN, cavFlag
    (local.set $mergedNf (i32.const 0))
    (local.set $t (i32.const 0))
    (block $et (loop $lt
      (br_if $et (i32.ge_u (local.get $t) (i32.const 1024)))
      (local.set $nf (i32.const 0))
      (local.set $d (i32.const 0))
      (block $edc (loop $ldc
        (br_if $edc (i32.ge_u (local.get $d) (i32.const 6)))
        (local.set $nf (i32.add (local.get $nf) (i32.load (i32.add (local.get $cnts) (i32.mul (i32.const 4) (i32.add (i32.mul (local.get $t) (i32.const 6)) (local.get $d)))))))
        (local.set $d (i32.add (local.get $d) (i32.const 1)))
        (br $ldc)))
      (if (i32.and (i32.ne (local.get $nf) (i32.const 0)) (local.get $ta))
        (then
          (if (i32.ne (i32.load8_u (i32.add (global.get $LAY) (i32.mul (local.get $t) (i32.const 6)))) (i32.const 255))
            (then (local.set $mergedNf (i32.add (local.get $mergedNf) (local.get $nf)))))))
      (local.set $t (i32.add (local.get $t) (i32.const 1)))
      (br $lt)))

    ;; emit merged
    (i32.store (local.get $out) (local.get $mergedNf))
    (local.set $sec (i32.add (local.get $out) (i32.const 32)))
    (if (local.get $mergedNf)
      (then
        (local.set $nf (local.get $mergedNf))
        (local.set $u16 (i32.le_u (i32.mul (local.get $nf) (i32.const 4)) (i32.const 65535)))
        (local.set $pos (call $alloc (i32.mul (local.get $nf) (i32.const 48))))
        (local.set $nor (call $alloc (i32.mul (local.get $nf) (i32.const 12))))
        (local.set $uv (call $alloc (i32.mul (local.get $nf) (i32.const 8))))
        (local.set $lay (call $alloc (i32.mul (local.get $nf) (i32.const 4))))
        (local.set $ind (call $alloc (i32.mul (local.get $nf) (i32.mul (i32.const 6) (select (i32.const 2) (i32.const 4) (local.get $u16))))))
        (i32.store offset=4 (local.get $out) (local.get $pos))
        (i32.store offset=8 (local.get $out) (local.get $nor))
        (i32.store offset=12 (local.get $out) (local.get $uv))
        (i32.store offset=16 (local.get $out) (local.get $lay))
        (i32.store offset=20 (local.get $out) (local.get $ind))
        (i32.store offset=24 (local.get $out) (local.get $u16))
        (local.set $f (i32.const 0))
        (local.set $t (i32.const 0))
        (block $mt (loop $mlt
          (br_if $mt (i32.ge_u (local.get $t) (i32.const 1024)))
          (local.set $isM (i32.const 0))
          (if (local.get $ta) (then (local.set $isM (i32.ne (i32.load8_u (i32.add (global.get $LAY) (i32.mul (local.get $t) (i32.const 6)))) (i32.const 255)))))
          (if (local.get $isM)
            (then
              (local.set $d (i32.const 0))
              (block $md (loop $mld
                (br_if $md (i32.ge_u (local.get $d) (i32.const 6)))
                (local.set $ly (i32.load8_u (i32.add (i32.add (global.get $LAY) (i32.mul (local.get $t) (i32.const 6))) (local.get $d))))
                (local.set $i (i32.const 0))
                (block $mi (loop $mli
                  (br_if $mi (i32.ge_u (local.get $i) (global.get $nrec)))
                  (local.set $o (i32.add (global.get $rec) (i32.mul (local.get $i) (i32.const 12))))
                  (if (i32.and (i32.eq (i32.load16_u (local.get $o)) (local.get $t)) (i32.eq (i32.load16_u offset=2 (local.get $o)) (local.get $d)))
                    (then
                      (local.set $rx (i32.load16_u offset=4 (local.get $o)))
                      (local.set $ry (i32.load16_u offset=6 (local.get $o)))
                      (local.set $rz (i32.load16_u offset=8 (local.get $o)))
                      (local.set $v (i32.const 0))
                      (block $mv (loop $mlv
                        (br_if $mv (i32.ge_u (local.get $v) (i32.const 4)))
                        (local.set $q (i32.add (i32.mul (local.get $f) (i32.const 12)) (i32.mul (local.get $v) (i32.const 3))))
                        (f32.store (i32.add (local.get $pos) (i32.mul (local.get $q) (i32.const 4))) (f32.convert_i32_s (i32.add (local.get $rx) (call $corner (local.get $d) (local.get $v) (i32.const 0)))))
                        (f32.store offset=4 (i32.add (local.get $pos) (i32.mul (local.get $q) (i32.const 4))) (f32.convert_i32_s (i32.add (local.get $ry) (call $corner (local.get $d) (local.get $v) (i32.const 1)))))
                        (f32.store offset=8 (i32.add (local.get $pos) (i32.mul (local.get $q) (i32.const 4))) (f32.convert_i32_s (i32.add (local.get $rz) (call $corner (local.get $d) (local.get $v) (i32.const 2)))))
                        (local.set $nn (select (i32.const 1) (select (i32.const 255) (i32.const 0) (i32.eq (local.get $d) (i32.const 1))) (i32.eq (local.get $d) (i32.const 0))))
                        (i32.store8 (i32.add (local.get $nor) (local.get $q)) (local.get $nn))
                        (local.set $nn (select (i32.const 1) (select (i32.const 255) (i32.const 0) (i32.eq (local.get $d) (i32.const 3))) (i32.eq (local.get $d) (i32.const 2))))
                        (i32.store8 offset=1 (i32.add (local.get $nor) (local.get $q)) (local.get $nn))
                        (local.set $nn (select (i32.const 1) (select (i32.const 255) (i32.const 0) (i32.eq (local.get $d) (i32.const 5))) (i32.eq (local.get $d) (i32.const 4))))
                        (i32.store8 offset=2 (i32.add (local.get $nor) (local.get $q)) (local.get $nn))
                        (i32.store8 (i32.add (local.get $uv) (i32.add (i32.mul (local.get $f) (i32.const 8)) (i32.mul (local.get $v) (i32.const 2)))) (select (i32.const 1) (i32.const 0) (i32.or (i32.eq (local.get $v) (i32.const 1)) (i32.eq (local.get $v) (i32.const 2)))))
                        (i32.store8 offset=1 (i32.add (local.get $uv) (i32.add (i32.mul (local.get $f) (i32.const 8)) (i32.mul (local.get $v) (i32.const 2)))) (select (i32.const 1) (i32.const 0) (i32.ge_u (local.get $v) (i32.const 2))))
                        (i32.store8 (i32.add (local.get $lay) (i32.add (i32.mul (local.get $f) (i32.const 4)) (local.get $v))) (local.get $ly))
                        (local.set $v (i32.add (local.get $v) (i32.const 1)))
                        (br $mlv)))
                      (local.set $b4 (i32.mul (local.get $f) (i32.const 4)))
                      (local.set $o6 (i32.mul (local.get $f) (i32.const 6)))
                      (if (local.get $u16)
                        (then
                          (i32.store16 (i32.add (local.get $ind) (i32.mul (local.get $o6) (i32.const 2))) (local.get $b4))
                          (i32.store16 offset=2 (i32.add (local.get $ind) (i32.mul (local.get $o6) (i32.const 2))) (i32.add (local.get $b4) (i32.const 1)))
                          (i32.store16 offset=4 (i32.add (local.get $ind) (i32.mul (local.get $o6) (i32.const 2))) (i32.add (local.get $b4) (i32.const 2)))
                          (i32.store16 offset=6 (i32.add (local.get $ind) (i32.mul (local.get $o6) (i32.const 2))) (local.get $b4))
                          (i32.store16 offset=8 (i32.add (local.get $ind) (i32.mul (local.get $o6) (i32.const 2))) (i32.add (local.get $b4) (i32.const 2)))
                          (i32.store16 offset=10 (i32.add (local.get $ind) (i32.mul (local.get $o6) (i32.const 2))) (i32.add (local.get $b4) (i32.const 3))))
                        (else
                          (i32.store (i32.add (local.get $ind) (i32.mul (local.get $o6) (i32.const 4))) (local.get $b4))
                          (i32.store offset=4 (i32.add (local.get $ind) (i32.mul (local.get $o6) (i32.const 4))) (i32.add (local.get $b4) (i32.const 1)))
                          (i32.store offset=8 (i32.add (local.get $ind) (i32.mul (local.get $o6) (i32.const 4))) (i32.add (local.get $b4) (i32.const 2)))
                          (i32.store offset=12 (i32.add (local.get $ind) (i32.mul (local.get $o6) (i32.const 4))) (local.get $b4))
                          (i32.store offset=16 (i32.add (local.get $ind) (i32.mul (local.get $o6) (i32.const 4))) (i32.add (local.get $b4) (i32.const 2)))
                          (i32.store offset=20 (i32.add (local.get $ind) (i32.mul (local.get $o6) (i32.const 4))) (i32.add (local.get $b4) (i32.const 3)))))
                      (local.set $f (i32.add (local.get $f) (i32.const 1))))
                  )
                  (local.set $i (i32.add (local.get $i) (i32.const 1)))
                  (br $mli)))
                (local.set $d (i32.add (local.get $d) (i32.const 1)))
                (br $mld)))))
          (local.set $t (i32.add (local.get $t) (i32.const 1)))
          (br $mlt)))))

    ;; leftover types section pointer
    (local.set $sec (global.get $hp))
    (i32.store offset=28 (local.get $out) (local.get $sec))
    (local.set $ntypes (i32.const 0))
    ;; reserve count slot
    (drop (call $alloc (i32.const 16)))
    (local.set $t (i32.const 0))
    (block $ot (loop $olt
      (br_if $ot (i32.ge_u (local.get $t) (i32.const 1024)))
      (local.set $nf (i32.const 0))
      (local.set $d (i32.const 0))
      (block $odc (loop $oldc
        (br_if $odc (i32.ge_u (local.get $d) (i32.const 6)))
        (local.set $nf (i32.add (local.get $nf) (i32.load (i32.add (local.get $cnts) (i32.mul (i32.const 4) (i32.add (i32.mul (local.get $t) (i32.const 6)) (local.get $d)))))))
        (local.set $d (i32.add (local.get $d) (i32.const 1)))
        (br $oldc)))
      (local.set $isM (i32.const 0))
      (if (i32.and (local.get $ta) (i32.ne (local.get $nf) (i32.const 0)))
        (then (local.set $isM (i32.ne (i32.load8_u (i32.add (global.get $LAY) (i32.mul (local.get $t) (i32.const 6)))) (i32.const 255)))))
      (if (i32.and (i32.ne (local.get $nf) (i32.const 0)) (i32.eqz (local.get $isM)))
        (then
          (local.set $ntypes (i32.add (local.get $ntypes) (i32.const 1)))
          ;; descriptor 16 i32: type, nf, pos, nor, uv, ind, dircounts[6] stored after? keep 12 ints = 48 bytes
          (local.set $tl (call $alloc (i32.const 64)))
          (i32.store (local.get $tl) (local.get $t))
          (i32.store offset=4 (local.get $tl) (local.get $nf))
          (local.set $pos (call $alloc (i32.mul (local.get $nf) (i32.const 48))))
          (local.set $nor (call $alloc (i32.mul (local.get $nf) (i32.const 48))))
          (local.set $uv (call $alloc (i32.mul (local.get $nf) (i32.const 32))))
          (local.set $ind (call $alloc (i32.mul (local.get $nf) (i32.const 24))))
          (i32.store offset=8 (local.get $tl) (local.get $pos))
          (i32.store offset=12 (local.get $tl) (local.get $nor))
          (i32.store offset=16 (local.get $tl) (local.get $uv))
          (i32.store offset=20 (local.get $tl) (local.get $ind))
          (local.set $f (i32.const 0))
          (local.set $d (i32.const 0))
          (block $od (loop $old
            (br_if $od (i32.ge_u (local.get $d) (i32.const 6)))
            (local.set $dc (i32.const 0))
            (local.set $i (i32.const 0))
            (block $oi (loop $oli
              (br_if $oi (i32.ge_u (local.get $i) (global.get $nrec)))
              (local.set $o (i32.add (global.get $rec) (i32.mul (local.get $i) (i32.const 12))))
              (if (i32.and (i32.eq (i32.load16_u (local.get $o)) (local.get $t)) (i32.eq (i32.load16_u offset=2 (local.get $o)) (local.get $d)))
                (then
                  (local.set $rx (i32.load16_u offset=4 (local.get $o)))
                  (local.set $ry (i32.load16_u offset=6 (local.get $o)))
                  (local.set $rz (i32.load16_u offset=8 (local.get $o)))
                  (local.set $v (i32.const 0))
                  (block $ov (loop $olv
                    (br_if $ov (i32.ge_u (local.get $v) (i32.const 4)))
                    (local.set $q (i32.add (i32.mul (local.get $f) (i32.const 12)) (i32.mul (local.get $v) (i32.const 3))))
                    (f32.store (i32.add (local.get $pos) (i32.mul (local.get $q) (i32.const 4))) (f32.convert_i32_s (i32.add (local.get $rx) (call $corner (local.get $d) (local.get $v) (i32.const 0)))))
                    (f32.store offset=4 (i32.add (local.get $pos) (i32.mul (local.get $q) (i32.const 4))) (f32.convert_i32_s (i32.add (local.get $ry) (call $corner (local.get $d) (local.get $v) (i32.const 1)))))
                    (f32.store offset=8 (i32.add (local.get $pos) (i32.mul (local.get $q) (i32.const 4))) (f32.convert_i32_s (i32.add (local.get $rz) (call $corner (local.get $d) (local.get $v) (i32.const 2)))))
                    (f32.store (i32.add (local.get $nor) (i32.mul (local.get $q) (i32.const 4))) (f32.convert_i32_s (select (i32.const 1) (select (i32.const -1) (i32.const 0) (i32.eq (local.get $d) (i32.const 1))) (i32.eq (local.get $d) (i32.const 0)))))
                    (f32.store offset=4 (i32.add (local.get $nor) (i32.mul (local.get $q) (i32.const 4))) (f32.convert_i32_s (select (i32.const 1) (select (i32.const -1) (i32.const 0) (i32.eq (local.get $d) (i32.const 3))) (i32.eq (local.get $d) (i32.const 2)))))
                    (f32.store offset=8 (i32.add (local.get $nor) (i32.mul (local.get $q) (i32.const 4))) (f32.convert_i32_s (select (i32.const 1) (select (i32.const -1) (i32.const 0) (i32.eq (local.get $d) (i32.const 5))) (i32.eq (local.get $d) (i32.const 4)))))
                    (f32.store (i32.add (local.get $uv) (i32.mul (i32.add (i32.mul (local.get $f) (i32.const 8)) (i32.mul (local.get $v) (i32.const 2))) (i32.const 4))) (f32.convert_i32_s (select (i32.const 1) (i32.const 0) (i32.or (i32.eq (local.get $v) (i32.const 1)) (i32.eq (local.get $v) (i32.const 2))))))
                    (f32.store offset=4 (i32.add (local.get $uv) (i32.mul (i32.add (i32.mul (local.get $f) (i32.const 8)) (i32.mul (local.get $v) (i32.const 2))) (i32.const 4))) (f32.convert_i32_s (select (i32.const 1) (i32.const 0) (i32.ge_u (local.get $v) (i32.const 2)))))
                    (local.set $v (i32.add (local.get $v) (i32.const 1)))
                    (br $olv)))
                  (local.set $b4 (i32.mul (local.get $f) (i32.const 4)))
                  (local.set $o6 (i32.mul (local.get $f) (i32.const 6)))
                  (i32.store (i32.add (local.get $ind) (i32.mul (local.get $o6) (i32.const 4))) (local.get $b4))
                  (i32.store offset=4 (i32.add (local.get $ind) (i32.mul (local.get $o6) (i32.const 4))) (i32.add (local.get $b4) (i32.const 1)))
                  (i32.store offset=8 (i32.add (local.get $ind) (i32.mul (local.get $o6) (i32.const 4))) (i32.add (local.get $b4) (i32.const 2)))
                  (i32.store offset=12 (i32.add (local.get $ind) (i32.mul (local.get $o6) (i32.const 4))) (local.get $b4))
                  (i32.store offset=16 (i32.add (local.get $ind) (i32.mul (local.get $o6) (i32.const 4))) (i32.add (local.get $b4) (i32.const 2)))
                  (i32.store offset=20 (i32.add (local.get $ind) (i32.mul (local.get $o6) (i32.const 4))) (i32.add (local.get $b4) (i32.const 3)))
                  (local.set $f (i32.add (local.get $f) (i32.const 1)))
                  (local.set $dc (i32.add (local.get $dc) (i32.const 1)))))
              (local.set $i (i32.add (local.get $i) (i32.const 1)))
              (br $oli)))
            (i32.store (i32.add (local.get $tl) (i32.add (i32.const 24) (i32.mul (local.get $d) (i32.const 4)))) (local.get $dc))
            (local.set $d (i32.add (local.get $d) (i32.const 1)))
            (br $old)))))
      (local.set $t (i32.add (local.get $t) (i32.const 1)))
      (br $olt)))
    (i32.store (local.get $sec) (local.get $ntypes))

    ;; lists grouped by type ascending
    (local.set $sec (global.get $hp))
    (i32.store offset=32 (local.get $out) (local.get $sec))
    (drop (call $alloc (i32.const 16)))
    (local.set $cntL (call $alloc (i32.mul (i32.const 1024) (i32.const 4))))
    (memory.fill (local.get $cntL) (i32.const 0) (i32.mul (i32.const 1024) (i32.const 4)))
    (local.set $i (i32.const 0))
    (block $cl (loop $lcl
      (br_if $cl (i32.ge_u (local.get $i) (global.get $nlrec)))
      (local.set $rt (i32.load16_u (i32.add (global.get $lrec) (i32.mul (local.get $i) (i32.const 8)))))
      (if (i32.lt_u (local.get $rt) (i32.const 1024))
        (then
          (local.set $k (i32.add (local.get $cntL) (i32.mul (local.get $rt) (i32.const 4))))
          (i32.store (local.get $k) (i32.add (i32.load (local.get $k)) (i32.const 1)))))
      (local.set $i (i32.add (local.get $i) (i32.const 1)))
      (br $lcl)))
    (local.set $nl (i32.const 0))
    (local.set $t (i32.const 0))
    (block $gl (loop $lgl
      (br_if $gl (i32.ge_u (local.get $t) (i32.const 1024)))
      (local.set $nf (i32.load (i32.add (local.get $cntL) (i32.mul (local.get $t) (i32.const 4)))))
      (if (local.get $nf)
        (then
          (local.set $nl (i32.add (local.get $nl) (i32.const 1)))
          (local.set $tl (call $alloc (i32.const 16)))
          (i32.store (local.get $tl) (local.get $t))
          (i32.store offset=4 (local.get $tl) (local.get $nf))
          (local.set $pos (call $alloc (i32.mul (local.get $nf) (i32.const 6))))
          (i32.store offset=8 (local.get $tl) (local.get $pos))
          (local.set $k (i32.const 0))
          (local.set $i (i32.const 0))
          (block $gi (loop $lgi
            (br_if $gi (i32.ge_u (local.get $i) (global.get $nlrec)))
            (local.set $o (i32.add (global.get $lrec) (i32.mul (local.get $i) (i32.const 8))))
            (if (i32.eq (i32.load16_u (local.get $o)) (local.get $t))
              (then
                (i32.store16 (i32.add (local.get $pos) (i32.mul (local.get $k) (i32.const 6))) (i32.load16_u offset=2 (local.get $o)))
                (i32.store16 offset=2 (i32.add (local.get $pos) (i32.mul (local.get $k) (i32.const 6))) (i32.load16_u offset=4 (local.get $o)))
                (i32.store16 offset=4 (i32.add (local.get $pos) (i32.mul (local.get $k) (i32.const 6))) (i32.load16_u offset=6 (local.get $o)))
                (local.set $k (i32.add (local.get $k) (i32.const 1)))))
            (local.set $i (i32.add (local.get $i) (i32.const 1)))
            (br $lgi)))))
      (local.set $t (i32.add (local.get $t) (i32.const 1)))
      (br $lgl)))
    (i32.store (local.get $sec) (local.get $nl))
    (i32.store offset=36 (local.get $out) (global.get $cavN))
    (i32.store offset=40 (local.get $out) (i32.ne (global.get $CS) (i32.const 0)))
    (i32.store offset=44 (local.get $out) (global.get $hp))
    (global.set $hp (local.get $heap0))
    (global.get $resbase)
  )
)
