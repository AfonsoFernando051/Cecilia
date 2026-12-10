# Fluxo de branches e releases

Em vigor desde 10/12/2026. A `main` guarda o que foi lançado; o trabalho do dia a dia acontece na `develop`.

| Branch | Para quê | Sai de | Volta para |
|---|---|---|---|
| `main` | Versões lançadas. Só recebe releases e correções urgentes, por pull request | — | — |
| `develop` | Integração do que vai na próxima release | `main` | `main`, numa release |
| `feat/…`, `fix/…`, `refactor/…`, `test/…`, `ci/…`, `docs/…` | Uma mudança | `develop` | `develop` |
| `hotfix/…` | Correção urgente do que está na `main` | `main` | `main` e depois `develop` |

## Dia a dia

```sh
git switch develop
git pull --ff-only
git switch -c feat/nome-curto
# commits no padrão Conventional Commits
git push -u origin feat/nome-curto
```

Abra o pull request com **base `develop`** e faça o merge com a CI verde, sem squash nem rebase.

## Release

1. Na `develop`, com a CI verde, confira o que o [checklist de entrega](ENGINEERING_STANDARDS.md#8-entrega) pede e atualize o [backlog](../BACKLOG.md).
2. Abra o pull request `develop` → `main` e faça o merge com **merge commit**. Squash ou rebase fariam as duas branches divergirem.
3. Marque a versão e traga o merge de volta para a `develop`:

   ```sh
   git switch main
   git pull --ff-only
   git tag -a vX.Y.Z -m "vX.Y.Z"
   git push origin vX.Y.Z
   git switch develop
   git merge main
   git push
   ```

A numeração proposta é a [SemVer](https://semver.org/lang/pt-BR/): `X` para mudança incompatível, `Y` para funcionalidade, `Z` para correção. Ainda não há versão marcada.

## Correção urgente

```sh
git switch main
git pull --ff-only
git switch -c hotfix/nome-curto
```

Comece pelo teste que reproduz o erro. Abra o pull request com base `main`, marque a versão `Z` seguinte e leve a correção para a `develop` com `git merge main`.

## Publicação

A homologação ([DEPLOY.md](DEPLOY.md)) publica o que estiver na pasta de trabalho. Publique-a a partir da `develop`, para validar antes da release. A produção, quando existir, sai somente de uma tag na `main`.
