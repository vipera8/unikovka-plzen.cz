# Vodárenská věž – podklady pro změnu šifry

Tento dokument obsahuje schválené české texty a hodnoty připravené ke vložení do listu `Secrets` v Google tabulce. Patří k řádku zastávky `stationId = 9`.

## Co se nemění

- Nápověda 1
- text „Chci vědět víc“
- kód zámku `RYHAR`
- čas na hodinkách `18:05`
- souřadnice v dopise: 10. řádek, 12. slovo

## Nápověda 1

Čas na hodinkách 18:05 se shoduje s rokem 1805 na pamětní desce Josefa Škody. Tato shoda vás navede na den a měsíc, které použijete jako souřadnice ke čtení Grollova dopisu. V dopise hledáte jedno důležité slovo, na které potom využijete dešifrovací kolečko.

## Nápověda 2

Z pamětní desky použijte čísla 10 a 12. V Grollově dopise tedy najděte 10. řádek a jeho 12. slovo.

Oslovení počítejte jako první řádek.

Nalezené slovo převeďte pomocí dešifrovacího kolečka. Čísla potřebná k jeho nastavení najdete uvnitř víčka hodinek.

## Nápověda 3

Slovo, které jste měli najít v Grollově dopise, je „JOSEF“ — tedy písmena J, O, S, E, F.

Uvnitř víčka hodinek najdete pět čísel: 8, 10, 15, 22 a 12. Každé číslo patří k jednomu písmenu slova JOSEF ve stejném pořadí.

Začněte písmenem J a číslem 8. Otočte vnitřním kolečkem tak, aby bylo písmeno A u čísla 8. Potom najděte J na vnitřním kolečku a na stejném místě přečtěte písmeno z vnějšího kolečka: R.

Před převodem každého dalšího písmene nastavte kolečko znovu: pro O na 10, pro S na 15, pro E na 22 a pro F na 12. Původní písmeno vždy najděte na vnitřním kolečku a výsledné písmeno přečtěte na vnějším kolečku.

## Řešení

Každé písmeno slova JOSEF převeďte pomocí příslušného čísla z víčka hodinek:

J + 8 → R  
O + 10 → Y  
S + 15 → H  
E + 22 → A  
F + 12 → R

Kód k zámku je: RYHAR

## Hodnoty pro Google tabulku

Do sloupce `hintsJson` vložte celý následující JSON na jeden řádek:

```json
["Čas na hodinkách 18:05 se shoduje s rokem 1805 na pamětní desce Josefa Škody. Tato shoda vás navede na den a měsíc, které použijete jako souřadnice ke čtení Grollova dopisu. V dopise hledáte jedno důležité slovo, na které potom využijete dešifrovací kolečko.","Z pamětní desky použijte čísla 10 a 12. V Grollově dopise tedy najděte 10. řádek a jeho 12. slovo.\n\nOslovení počítejte jako první řádek.\n\nNalezené slovo převeďte pomocí dešifrovacího kolečka. Čísla potřebná k jeho nastavení najdete uvnitř víčka hodinek.","Slovo, které jste měli najít v Grollově dopise, je „JOSEF“ — tedy písmena J, O, S, E, F.\n\nUvnitř víčka hodinek najdete pět čísel: 8, 10, 15, 22 a 12. Každé číslo patří k jednomu písmenu slova JOSEF ve stejném pořadí.\n\nZačněte písmenem J a číslem 8. Otočte vnitřním kolečkem tak, aby bylo písmeno A u čísla 8. Potom najděte J na vnitřním kolečku a na stejném místě přečtěte písmeno z vnějšího kolečka: R.\n\nPřed převodem každého dalšího písmene nastavte kolečko znovu: pro O na 10, pro S na 15, pro E na 22 a pro F na 12. Původní písmeno vždy najděte na vnitřním kolečku a výsledné písmeno přečtěte na vnějším kolečku."]
```

Do sloupce `solutionJson` vložte celý následující JSON na jeden řádek:

```json
"Každé písmeno slova JOSEF převeďte pomocí příslušného čísla z víčka hodinek:\n\nJ + 8 → R\nO + 10 → Y\nS + 15 → H\nE + 22 → A\nF + 12 → R\n\nKód k zámku je: RYHAR"
```

## Audio

Schválené úvodní audio je připravené v projektu jako:

`assets/audio/09_Vodarenska_vez_a_masne_kramy_audio_Groll_uvod_Josef.mp3`

Zastávka 9 je na tento soubor nastavená v `game-data.js`.
